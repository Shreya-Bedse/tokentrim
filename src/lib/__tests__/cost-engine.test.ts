import { describe, expect, it } from 'vitest';
import {
  computeCostAfterCaching,
  computeListMonthlyCost,
  optimizeWorkload,
  optimizeWorkloadLine,
} from '../cost-engine';
import { MODEL_CATALOG, getModelById } from '../models';
import { WorkloadLineInput } from '../types';

describe('model catalog completeness', () => {
  it('covers 6 required providers with flagship, mid, and smallest tiers', () => {
    const providers = ['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq'] as const;
    for (const provider of providers) {
      const models = MODEL_CATALOG.filter((m) => m.provider === provider);
      expect(models.length).toBeGreaterThanOrEqual(3);
      expect(models.some((m) => m.role === 'flagship')).toBe(true);
      expect(models.some((m) => m.role === 'mid')).toBe(true);
      expect(models.some((m) => m.role === 'smallest')).toBe(true);
    }
  });
});

describe('cost-engine', () => {
  it('calculates exact baseline monthly list spend from published token prices', () => {
    const astra = getModelById('gpt-6.3-astra')!;
    // 100,000 requests * (2,000 input + 500 output)
    // Input: 200M tokens * $8/1M = $1,600
    // Output: 50M tokens * $40/1M = $2,000
    // Total = $3,600
    const cost = computeListMonthlyCost(astra, 100_000, 2_000, 500);
    expect(cost).toBeCloseTo(3600, 5);
  });

  it('never double-counts levers: sum of levers equals total reduction and caching/batch run on replacement model', () => {
    const line: WorkloadLineInput = {
      id: 'support-bot',
      name: 'Customer support chat',
      provider: 'openai',
      modelId: 'gpt-6.3-astra',
      requestsPerMonth: 40_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 400,
      taskType: 'chat',
      qualityRequirement: 'good_enough',
      repeatedPrefixShare: 0.7, // 2,100 prefix tokens >= 1024
      deferrableBatchShare: 0.5,
    };

    const result = optimizeWorkloadLine(line);
    const leverSum =
      result.levers.downgrade +
      result.levers.routing +
      result.levers.caching +
      result.levers.batch;

    // Conservation invariant: C0 - (downgrade + routing + caching + batch) == optimizedMonthlyCost
    expect(Math.abs(result.currentMonthlyCost - leverSum - result.optimizedMonthlyCost)).toBeLessThanOrEqual(
      0.03
    );
    expect(result.levers.downgrade).toBeGreaterThan(0);

    // Proof against double-counting: naive caching savings on original GPT-6.3 Astra alone
    // would exceed the entire post-downgrade spend!
    const astra = getModelById('gpt-6.3-astra')!;
    const naiveAstraCaching =
      result.currentMonthlyCost -
      computeCostAfterCaching(astra, 40_000, 3_000, 400, 0.7).costAfterCaching;
    expect(result.levers.caching).toBeLessThan(naiveAstraCaching);
  });

  it('respects quality requirements: must_stay_frontier stays frontier, cheapest_that_works disables redundant routing', () => {
    const base: Omit<WorkloadLineInput, 'qualityRequirement'> = {
      id: 'code-gen',
      name: 'Code assistant',
      provider: 'openai',
      modelId: 'gpt-6.3-astra',
      requestsPerMonth: 20_000,
      avgInputTokens: 2_500,
      avgOutputTokens: 800,
      taskType: 'code_generation',
      repeatedPrefixShare: 0.5,
      deferrableBatchShare: 0,
    };

    const frontierResult = optimizeWorkloadLine({
      ...base,
      qualityRequirement: 'must_stay_frontier',
    });
    expect(frontierResult.recommendedModel.taskTiers.code_generation).toBe('frontier');
    expect(frontierResult.levers.routing).toBeGreaterThan(0);

    const cheapestResult = optimizeWorkloadLine({
      ...base,
      qualityRequirement: 'cheapest_that_works',
    });
    expect(cheapestResult.levers.routing).toBe(0);
    expect(cheapestResult.optimizedMonthlyCost).toBeLessThan(frontierResult.optimizedMonthlyCost);
  });

  it('enforces minimum cache prefix thresholds and Anthropic cache write multipliers', () => {
    const geminiCarbon = getModelById('gemini-4-carbon')!;
    // 2,000 input * 0.5 prefix = 1,000 tokens < 4,096 Gemini minimum -> caching must not trigger
    const geminiShort = computeCostAfterCaching(geminiCarbon, 10_000, 2_000, 200, 0.5);
    expect(geminiShort.applied).toBe(false);
    expect(geminiShort.skipReason).toContain('4,096');

    // 10,000 input * 0.6 prefix = 6,000 tokens >= 4,096 -> triggers
    const geminiLong = computeCostAfterCaching(geminiCarbon, 10_000, 10_000, 200, 0.6);
    expect(geminiLong.applied).toBe(true);

    // Anthropic 1.25x write multiplier means sparse volume gets smaller discount than 1.0x write
    const claudeOpus = getModelById('claude-opus-5-5')!;
    const opusLowVol = computeCostAfterCaching(claudeOpus, 100, 4_000, 200, 0.5);
    const opusHighVol = computeCostAfterCaching(claudeOpus, 10_000, 4_000, 200, 0.5);
    const lowRatio = opusLowVol.costAfterCaching / computeListMonthlyCost(claudeOpus, 100, 4_000, 200);
    const highRatio =
      opusHighVol.costAfterCaching / computeListMonthlyCost(claudeOpus, 10_000, 4_000, 200);
    expect(highRatio).toBeLessThan(lowRatio);
  });

  it('applies batch savings only when active model supports batch/off-peak pricing', () => {
    // Groq Llama 3.1 8B has no batch discount -> batch lever must be 0
    const groqLine: WorkloadLineInput = {
      id: 'groq-tagging',
      name: 'Ticket tagging on Groq',
      provider: 'groq',
      modelId: 'llama-3.1-8b-instant',
      requestsPerMonth: 200_000,
      avgInputTokens: 600,
      avgOutputTokens: 50,
      taskType: 'classification_extraction',
      qualityRequirement: 'cheapest_that_works',
      repeatedPrefixShare: 0,
      deferrableBatchShare: 1.0,
    };

    const groqResult = optimizeWorkloadLine(groqLine);
    expect(groqResult.recommendedModel.id).toBe('llama-3.1-8b-instant');
    expect(groqResult.levers.batch).toBe(0);
    expect(groqResult.alreadyEfficient).toBe(true);
  });

  it('honestly flags already-efficient workloads under $50/mo without inventing savings', () => {
    const report = optimizeWorkload([
      {
        id: 'efficient-job',
        name: 'Small extraction job',
        provider: 'groq',
        modelId: 'llama-3.1-8b-instant',
        requestsPerMonth: 50_000,
        avgInputTokens: 500,
        avgOutputTokens: 100,
        taskType: 'classification_extraction',
        qualityRequirement: 'cheapest_that_works',
        repeatedPrefixShare: 0,
        deferrableBatchShare: 0,
      },
    ]);

    expect(report.savingsBand).toBe('minimal');
    expect(report.totals.monthlySavings).toBe(0);
    expect(report.lines[0].alreadyEfficient).toBe(true);
  });

  it('applies Meterline 20% committed capacity on top of post-optimization spend and detects >$1k/mo high-savings band', () => {
    const report = optimizeWorkload([
      {
        id: 'line-1',
        name: 'Support bot',
        provider: 'openai',
        modelId: 'gpt-6.3-astra',
        requestsPerMonth: 40_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 500,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixShare: 0.6,
        deferrableBatchShare: 0,
      },
      {
        id: 'line-2',
        name: 'Nightly ticket tagging',
        provider: 'anthropic',
        modelId: 'claude-opus-5-5',
        requestsPerMonth: 200_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 100,
        taskType: 'classification_extraction',
        qualityRequirement: 'cheapest_that_works',
        repeatedPrefixShare: 0.5,
        deferrableBatchShare: 1.0,
      },
    ]);

    expect(report.savingsBand).toBe('high');
    expect(report.totals.monthlySavings).toBeGreaterThan(1000);
    expect(report.totals.withMeterlineMonthlyCost).toBeCloseTo(
      report.totals.optimizedMonthlyCost * 0.8,
      1
    );
    expect(report.totals.annualSavings).toBeCloseTo(report.totals.monthlySavings * 12, 1);
  });
});
