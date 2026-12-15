import { beforeEach, describe, expect, it } from 'vitest';
import { optimizeWorkload } from '../cost-engine';
import { sanitizePublicReport } from '../db';
import {
  IntakeLLMResponseSchema,
  normalizeExtractedLines,
} from '../intake-schema';
import {
  HARD_DAILY_LLM_SPEND_CAP_USD,
  __resetGuardStateForTests,
  checkAndReserveDailyLlmBudget,
  checkRateLimit,
} from '../rate-limit';

describe('LLM intake schema validation & normalization', () => {
  it('validates structured LLM JSON and normalizes legacy/unknown model IDs with inferred markers', () => {
    const rawLlmOutput = {
      lines: [
        {
          name: 'Customer Support Bot',
          provider: 'openai',
          modelId: 'gpt-4o-legacy', // unknown ID -> should safely map to OpenAI mid-tier & mark inferred
          requestsPerMonth: 40000,
          avgInputTokens: 2800,
          avgOutputTokens: 350,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 0.65,
          deferrableBatchShare: 0,
          inferredFields: ['avgInputTokens', 'avgOutputTokens', 'repeatedPrefixShare'],
        },
        {
          name: 'Nightly Ticket Tagger',
          provider: 'anthropic',
          modelId: 'claude-sonnet-5-5',
          requestsPerMonth: 200000,
          avgInputTokens: 600,
          avgOutputTokens: 60,
          taskType: 'classification_extraction',
          qualityRequirement: 'cheapest_that_works',
          repeatedPrefixShare: 0.3,
          deferrableBatchShare: 1.0,
          inferredFields: ['provider', 'modelId'],
        },
      ],
      notes: 'Converted daily ticket volume to monthly and estimated long system prompt.',
    };

    const parsed = IntakeLLMResponseSchema.safeParse(rawLlmOutput);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const normalized = normalizeExtractedLines(parsed.data);
    expect(normalized.lines).toHaveLength(2);
    expect(normalized.lines[0].modelId).toBe('gpt-6.2-sol');
    expect(normalized.lines[0].inferredFields).toContain('modelId');
    expect(normalized.lines[1].modelId).toBe('claude-sonnet-5-5');
    expect(normalized.lines[1].deferrableBatchShare).toBe(1);
  });

  it('rejects malformed, out-of-range, or incomplete LLM JSON outputs', () => {
    const badOutputs = [
      // Missing lines
      { notes: 'no lines here' },
      // Empty lines array
      { lines: [] },
      // Invalid provider enum
      {
        lines: [
          {
            name: 'Bad provider',
            provider: 'cohere',
            modelId: 'command-r',
            requestsPerMonth: 1000,
            avgInputTokens: 500,
            avgOutputTokens: 100,
            taskType: 'chat',
            qualityRequirement: 'good_enough',
            repeatedPrefixShare: 0,
            deferrableBatchShare: 0,
          },
        ],
      },
      // Negative request count & repeatedPrefixShare > 1
      {
        lines: [
          {
            name: 'Invalid math bounds',
            provider: 'openai',
            modelId: 'gpt-6.3-astra',
            requestsPerMonth: -50,
            avgInputTokens: 500,
            avgOutputTokens: 100,
            taskType: 'chat',
            qualityRequirement: 'good_enough',
            repeatedPrefixShare: 1.8,
            deferrableBatchShare: 0,
          },
        ],
      },
    ];

    for (const candidate of badOutputs) {
      const result = IntakeLLMResponseSchema.safeParse(candidate);
      expect(result.success).toBe(false);
    }
  });
});

describe('abuse protection & public report sanitization', () => {
  beforeEach(() => {
    __resetGuardStateForTests();
  });

  it('enforces per-IP sliding-window rate limits and resets after window expires', () => {
    const t0 = 1_700_000_000_000;
    expect(checkRateLimit('intake:1.2.3.4', 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit('intake:1.2.3.4', 2, 60_000, t0 + 1000).allowed).toBe(true);

    const third = checkRateLimit('intake:1.2.3.4', 2, 60_000, t0 + 2000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);

    // Different IP stays allowed
    expect(checkRateLimit('intake:5.6.7.8', 2, 60_000, t0 + 2000).allowed).toBe(true);

    // Window expiry restores quota
    expect(checkRateLimit('intake:1.2.3.4', 2, 60_000, t0 + 60_001).allowed).toBe(true);
  });

  it('hard-caps daily LLM spend under $5/day and resets on next UTC day', () => {
    const day1 = new Date('2026-12-15T12:00:00Z');
    const day2 = new Date('2026-12-16T00:01:00Z');

    // Reserve nearly the entire daily cap
    const first = checkAndReserveDailyLlmBudget(HARD_DAILY_LLM_SPEND_CAP_USD - 0.005, day1);
    expect(first.allowed).toBe(true);

    // Next $0.01 request exceeds $4.50 hard cap -> blocked
    const blocked = checkAndReserveDailyLlmBudget(0.01, day1);
    expect(blocked.allowed).toBe(false);

    // Next UTC day resets cap
    const nextDay = checkAndReserveDailyLlmBudget(0.01, day2);
    expect(nextDay.allowed).toBe(true);
  });

  it('strips any PII keys when creating a public report snapshot', () => {
    const lineWithExtra = {
      id: 'l1',
      name: 'Support Bot',
      provider: 'openai' as const,
      modelId: 'gpt-6.3-astra',
      requestsPerMonth: 10_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 300,
      taskType: 'chat' as const,
      qualityRequirement: 'good_enough' as const,
      repeatedPrefixShare: 0.5,
      deferrableBatchShare: 0,
      email: 'founder@secret-startup.com',
      companyName: 'Secret Startup Inc.',
    };

    const report = optimizeWorkload([lineWithExtra]);
    const sanitized = sanitizePublicReport({
      id: 'abc123',
      createdAt: '2026-12-15T12:00:00Z',
      lines: [lineWithExtra],
      report,
    });

    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain('founder@secret-startup.com');
    expect(serialized).not.toContain('Secret Startup Inc.');
  });
});
