import { MODEL_CATALOG, TASK_TYPE_LABELS, getModelById } from './models';
import {
  LeverBreakdown,
  LineOptimizationResult,
  ModelOptionComparison,
  ModelSpec,
  QualityRequirement,
  TaskQualityTier,
  TaskType,
  WorkloadLineInput,
  WorkloadOptimizationReport,
} from './types';

export const METERLINE_COMMITTED_DISCOUNT = 0.2;

/**
 * Assumed share of "easy / routine" requests that a lightweight router can safely
 * send to a small model while complex requests remain on the primary model.
 * Conservative defaults grounded in typical production traffic skew:
 * - Classification/extraction has high share of unambiguous inputs (50%)
 * - Summarisation has many short/template docs (40%)
 * - Chat & RAG have routine FAQs / single-hop lookups (35%)
 * - Code generation has boilerplate / docstrings (25%)
 * - Agentic multi-step workflows have mostly complex reasoning, only formatting/simple steps are routable (20%)
 */
export const EASY_ROUTING_SHARES: Record<TaskType, number> = {
  classification_extraction: 0.5,
  summarisation: 0.4,
  chat: 0.35,
  rag_qa: 0.35,
  code_generation: 0.25,
  agentic_multi_step: 0.2,
};

export const LEVER_ORDER_EXPLANATION: string[] = [
  '1. Model Downgrade: Switch to the lowest-cost model whose benchmarked quality tier meets your requirement for the task (evaluated on list prices).',
  '2. Complexity Routing: On remaining non-smallest traffic, route the routine/easy request share (20%–50% depending on task) to a small model while keeping complex requests on the primary model.',
  '3. Prompt Caching: Apply each active model’s real cache read/write rates and minimum prefix thresholds ONLY to the post-downgrade, post-routing input tokens.',
  '4. Batch / Off-Peak Pricing: Apply each active model’s Batch API or off-peak discount (typically 50%) ONLY to the deferrable share of the already-reduced spend.',
  '5. Meterline Committed Capacity: Apply Meterline’s flat 20% committed-use discount on top of the post-optimization list spend (never double-counted against earlier levers).',
];

const TIER_RANK: Record<TaskQualityTier, number> = {
  frontier: 3,
  strong: 2,
  efficient: 1,
  not_recommended: 0,
};

export function meetsQualityRequirement(
  tier: TaskQualityTier,
  requirement: QualityRequirement
): boolean {
  if (tier === 'not_recommended') return false;
  switch (requirement) {
    case 'must_stay_frontier':
      return tier === 'frontier';
    case 'good_enough':
      return tier === 'frontier' || tier === 'strong';
    case 'cheapest_that_works':
      return tier === 'frontier' || tier === 'strong' || tier === 'efficient';
  }
}

export function roundUsd(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function computeListMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  if (requestsPerMonth <= 0) return 0;
  const inputCost = (requestsPerMonth * avgInputTokens * model.inputPer1M) / 1_000_000;
  const outputCost = (requestsPerMonth * avgOutputTokens * model.outputPer1M) / 1_000_000;
  return inputCost + outputCost;
}

export interface CachingEvaluation {
  costAfterCaching: number;
  applied: boolean;
  skipReason: string | null;
}

/**
 * Evaluates prompt caching cost on a single model for a given monthly request volume.
 * Accounts for cache write multipliers (e.g., Anthropic 1.25x) and minimum prefix thresholds.
 */
export function computeCostAfterCaching(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number
): CachingEvaluation {
  const listCost = computeListMonthlyCost(
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens
  );
  const share = clamp01(repeatedPrefixShare);

  if (requestsPerMonth <= 0 || share <= 0) {
    return { costAfterCaching: listCost, applied: false, skipReason: null };
  }

  if (model.cachedInputPer1M === null) {
    return {
      costAfterCaching: listCost,
      applied: false,
      skipReason: `${model.name} does not offer discounted prompt caching.`,
    };
  }

  const prefixTokensPerReq = avgInputTokens * share;
  if (prefixTokensPerReq < model.minCacheTokens) {
    return {
      costAfterCaching: listCost,
      applied: false,
      skipReason: `Repeated prefix (~${Math.round(prefixTokensPerReq)} tokens) is below ${model.name}'s ${model.minCacheTokens.toLocaleString()}-token cache minimum.`,
    };
  }

  // Steady-state hit rate: 90% when volume >= 500 req/mo, 50% when sparse
  const hitRate = requestsPerMonth >= 500 ? 0.9 : 0.5;
  const writeRatePer1M = model.inputPer1M * model.cacheWriteMultiplier;
  const effectivePrefixRatePer1M =
    hitRate * model.cachedInputPer1M + (1 - hitRate) * writeRatePer1M;

  // Guard: never apply caching if write overhead exceeds standard input rate
  if (effectivePrefixRatePer1M >= model.inputPer1M) {
    return {
      costAfterCaching: listCost,
      applied: false,
      skipReason: `Request volume is too sparse to amortize cache write overhead on ${model.name}.`,
    };
  }

  const uncachedTokensPerReq = avgInputTokens * (1 - share);
  const inputCost =
    (requestsPerMonth *
      (uncachedTokensPerReq * model.inputPer1M + prefixTokensPerReq * effectivePrefixRatePer1M)) /
    1_000_000;
  const outputCost = (requestsPerMonth * avgOutputTokens * model.outputPer1M) / 1_000_000;

  return {
    costAfterCaching: inputCost + outputCost,
    applied: true,
    skipReason: null,
  };
}

export function computeCostAfterBatch(
  costBeforeBatch: number,
  model: ModelSpec,
  deferrableBatchShare: number
): number {
  const share = clamp01(deferrableBatchShare);
  if (share <= 0 || model.batchDiscount <= 0) {
    return costBeforeBatch;
  }
  return costBeforeBatch * (1 - share * model.batchDiscount);
}

function computeModelLeveragedCost(
  model: ModelSpec,
  line: WorkloadLineInput
): {
  listCost: number;
  afterCaching: number;
  afterBatch: number;
  cacheEval: CachingEvaluation;
} {
  const listCost = computeListMonthlyCost(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const cacheEval = computeCostAfterCaching(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare
  );
  const afterBatch = computeCostAfterBatch(
    cacheEval.costAfterCaching,
    model,
    line.deferrableBatchShare
  );
  return { listCost, afterCaching: cacheEval.costAfterCaching, afterBatch, cacheEval };
}

export function optimizeWorkloadLine(line: WorkloadLineInput): LineOptimizationResult {
  const currentModel = getModelById(line.modelId) ?? MODEL_CATALOG[0];
  const totalTokensPerRequest = line.avgInputTokens + line.avgOutputTokens;
  const prefixShare = clamp01(line.repeatedPrefixShare);
  const batchShare = clamp01(line.deferrableBatchShare);
  const normalizedLine: WorkloadLineInput = {
    ...line,
    requestsPerMonth: Math.max(0, line.requestsPerMonth),
    avgInputTokens: Math.max(0, line.avgInputTokens),
    avgOutputTokens: Math.max(0, line.avgOutputTokens),
    repeatedPrefixShare: prefixShare,
    deferrableBatchShare: batchShare,
  };

  const notes: string[] = [];
  const C0 = computeListMonthlyCost(
    currentModel,
    normalizedLine.requestsPerMonth,
    normalizedLine.avgInputTokens,
    normalizedLine.avgOutputTokens
  );

  // Eligible models that satisfy quality requirement AND fit context window
  const qualifiedModels = MODEL_CATALOG.filter(
    (m) =>
      meetsQualityRequirement(m.taskTiers[normalizedLine.taskType], normalizedLine.qualityRequirement) &&
      m.contextWindow >= totalTokensPerRequest
  );

  // For cost optimization, only consider switching to models whose list cost <= C0
  // (or keeping currentModel) so downgrade never produces negative savings.
  const downgradeCandidates = qualifiedModels.filter((m) => {
    const mList = computeListMonthlyCost(
      m,
      normalizedLine.requestsPerMonth,
      normalizedLine.avgInputTokens,
      normalizedLine.avgOutputTokens
    );
    return mList <= C0 + 1e-9;
  });

  if (!downgradeCandidates.some((m) => m.id === currentModel.id)) {
    downgradeCandidates.push(currentModel);
  }

  // Pick candidate that minimizes final cost after caching & batch (tie-break by list cost, then quality rank)
  const sortedCandidates = [...downgradeCandidates].sort((a, b) => {
    const aEval = computeModelLeveragedCost(a, normalizedLine);
    const bEval = computeModelLeveragedCost(b, normalizedLine);
    const diff = aEval.afterBatch - bEval.afterBatch;
    if (Math.abs(diff) > 0.01) return diff;
    const listDiff = aEval.listCost - bEval.listCost;
    if (Math.abs(listDiff) > 0.01) return listDiff;
    return TIER_RANK[b.taskTiers[normalizedLine.taskType]] - TIER_RANK[a.taskTiers[normalizedLine.taskType]];
  });

  const recommendedModel = sortedCandidates[0] ?? currentModel;
  const switchedModel = recommendedModel.id !== currentModel.id;

  const C1 = computeListMonthlyCost(
    recommendedModel,
    normalizedLine.requestsPerMonth,
    normalizedLine.avgInputTokens,
    normalizedLine.avgOutputTokens
  );
  const downgradeSavings = Math.max(0, C0 - C1);

  if (!switchedModel && qualifiedModels.length > 0) {
    const currentMeetsReq = meetsQualityRequirement(
      currentModel.taskTiers[normalizedLine.taskType],
      normalizedLine.qualityRequirement
    );
    if (!currentMeetsReq) {
      notes.push(
        `${currentModel.name} is already cheaper than any model in the "${normalizedLine.qualityRequirement.replace(/_/g, ' ')}" tier; keeping your current spend baseline rather than inventing savings.`
      );
    }
  }

  // Step 2: Complexity Routing (only when quality isn't already 'cheapest_that_works')
  let routingSmallModel: ModelSpec | null = null;
  let routingEasyShare = 0;

  if (normalizedLine.qualityRequirement !== 'cheapest_that_works') {
    const smallCandidates = MODEL_CATALOG.filter(
      (m) =>
        m.id !== recommendedModel.id &&
        meetsQualityRequirement(
  m.taskTiers[normalizedLine.taskType],
  normalizedLine.qualityRequirement
) &&
        m.contextWindow >= totalTokensPerRequest &&
        computeListMonthlyCost(
          m,
          normalizedLine.requestsPerMonth,
          normalizedLine.avgInputTokens,
          normalizedLine.avgOutputTokens
        ) < C1 - 1e-6
    ).sort((a, b) => {
      const aCost = computeModelLeveragedCost(a, normalizedLine).afterBatch;
      const bCost = computeModelLeveragedCost(b, normalizedLine).afterBatch;
      return aCost - bCost;
    });

    if (smallCandidates.length > 0) {
      routingSmallModel = smallCandidates[0];
      routingEasyShare = EASY_ROUTING_SHARES[normalizedLine.taskType];
    }
  }

  const primaryShare = 1 - routingEasyShare;
  const C1_primary = C1 * primaryShare;
  const C1_small = routingSmallModel
    ? computeListMonthlyCost(
        routingSmallModel,
        normalizedLine.requestsPerMonth * routingEasyShare,
        normalizedLine.avgInputTokens,
        normalizedLine.avgOutputTokens
      )
    : 0;
  const C2 = C1_primary + C1_small;
  const routingSavings = Math.max(0, C1 - C2);

  // Step 3: Prompt Caching on post-downgrade, post-routing traffic
  const primaryCacheEval = computeCostAfterCaching(
    recommendedModel,
    normalizedLine.requestsPerMonth * primaryShare,
    normalizedLine.avgInputTokens,
    normalizedLine.avgOutputTokens,
    prefixShare
  );
  const smallCacheEval = routingSmallModel
    ? computeCostAfterCaching(
        routingSmallModel,
        normalizedLine.requestsPerMonth * routingEasyShare,
        normalizedLine.avgInputTokens,
        normalizedLine.avgOutputTokens,
        prefixShare
      )
    : { costAfterCaching: 0, applied: false, skipReason: null };

  if (prefixShare > 0 && primaryCacheEval.skipReason) {
    notes.push(primaryCacheEval.skipReason);
  }

  const C3 = primaryCacheEval.costAfterCaching + smallCacheEval.costAfterCaching;
  const cachingSavings = Math.max(0, C2 - C3);

  // Step 4: Batch / Off-Peak Pricing on post-caching traffic
  const primaryAfterBatch = computeCostAfterBatch(
    primaryCacheEval.costAfterCaching,
    recommendedModel,
    batchShare
  );
  const smallAfterBatch = routingSmallModel
    ? computeCostAfterBatch(smallCacheEval.costAfterCaching, routingSmallModel, batchShare)
    : 0;

  if (batchShare > 0 && recommendedModel.batchDiscount === 0) {
    notes.push(`${recommendedModel.name} does not offer a batch pricing discount.`);
  }

  const C4 = primaryAfterBatch + smallAfterBatch;
  const batchSavings = Math.max(0, C3 - C4);

  // Step 5: Meterline Committed Capacity (flat 20% off remaining spend)
  const withMeterlineCost = C4 * (1 - METERLINE_COMMITTED_DISCOUNT);
  const meterlineCommittedSavings = C4 - withMeterlineCost;

  const totalLineSavings = Math.max(0, C0 - C4);
  const alreadyEfficient = totalLineSavings < 5 || (C0 > 0 && totalLineSavings / C0 < 0.05);

  // Build top 3 options comparison (from all qualified models + currentModel)
  const comparisonPool = new Map<string, ModelSpec>();
  for (const m of qualifiedModels) comparisonPool.set(m.id, m);
  comparisonPool.set(currentModel.id, currentModel);
  comparisonPool.set(recommendedModel.id, recommendedModel);

  const comparisons: ModelOptionComparison[] = Array.from(comparisonPool.values())
    .map((model) => {
      const evaluated = computeModelLeveragedCost(model, normalizedLine);
      return {
        model,
        qualityTier: model.taskTiers[normalizedLine.taskType],
        monthlyListCost: roundUsd(evaluated.listCost),
        monthlyLeveragedCost: roundUsd(evaluated.afterBatch),
        monthlySavingsVsCurrent: roundUsd(Math.max(0, C0 - evaluated.afterBatch)),
        tradeoffSummary: model.tradeoffNote,
        isCurrent: model.id === currentModel.id,
        isRecommended: model.id === recommendedModel.id,
      };
    })
    .sort((a, b) => {
      if (a.isRecommended && !b.isRecommended) return -1;
      if (!a.isRecommended && b.isRecommended) return 1;
      return a.monthlyLeveragedCost - b.monthlyLeveragedCost;
    });

  // Always include top 3 (ensure recommendedModel is first, then next 2 cheapest alternatives)
  const topThreeOptions = comparisons.slice(0, 3);

  const oneSentenceReason = buildOneSentenceReason({
    currentModel,
    recommendedModel,
    routingSmallModel,
    routingEasyShare,
    taskType: normalizedLine.taskType,
    downgradeSavings,
    routingSavings,
    cachingSavings,
    batchSavings,
    alreadyEfficient,
    C0,
  });

  const levers: LeverBreakdown = {
    downgrade: roundUsd(downgradeSavings),
    routing: roundUsd(routingSavings),
    caching: roundUsd(cachingSavings),
    batch: roundUsd(batchSavings),
    meterlineCommitted: roundUsd(meterlineCommittedSavings),
  };

  return {
    lineId: normalizedLine.id,
    lineName: normalizedLine.name,
    currentModel,
    recommendedModel,
    routingSmallModel,
    routingEasyShare,
    currentMonthlyCost: roundUsd(C0),
    optimizedMonthlyCost: roundUsd(C4),
    withMeterlineMonthlyCost: roundUsd(withMeterlineCost),
    monthlySavings: roundUsd(totalLineSavings),
    annualSavings: roundUsd(totalLineSavings * 12),
    levers,
    oneSentenceReason,
    notes,
    topThreeOptions,
    alreadyEfficient,
  };
}

function buildOneSentenceReason(params: {
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routingSmallModel: ModelSpec | null;
  routingEasyShare: number;
  taskType: TaskType;
  downgradeSavings: number;
  routingSavings: number;
  cachingSavings: number;
  batchSavings: number;
  alreadyEfficient: boolean;
  C0: number;
}): string {
  const {
    currentModel,
    recommendedModel,
    routingSmallModel,
    routingEasyShare,
    taskType,
    downgradeSavings,
    routingSavings,
    cachingSavings,
    batchSavings,
    alreadyEfficient,
    C0,
  } = params;

  if (C0 === 0) {
    return 'Zero monthly requests configured for this workload line.';
  }
  if (alreadyEfficient) {
    return `${currentModel.name} is already cost-optimal for your ${TASK_TYPE_LABELS[taskType].toLowerCase()} quality bar and usage pattern.`;
  }

  const parts: string[] = [];
  if (downgradeSavings > 0.5 && recommendedModel.id !== currentModel.id) {
    parts.push(`switch from ${currentModel.name} to ${recommendedModel.name}`);
  }
  if (routingSavings > 0.5 && routingSmallModel) {
    parts.push(
      `route ${Math.round(routingEasyShare * 100)}% of routine requests to ${routingSmallModel.name}`
    );
  }
  if (cachingSavings > 0.5) {
    parts.push('enable prefix prompt caching');
  }
  if (batchSavings > 0.5) {
    parts.push('shift deferrable traffic to 50% batch/off-peak pricing');
  }

  if (parts.length === 0) {
    return `Keep ${currentModel.name} and capture incremental savings from pricing optimizations.`;
  }

  const joined =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} without compromising ${TASK_TYPE_LABELS[taskType].toLowerCase()} quality.`;
}

export function optimizeWorkload(lines: WorkloadLineInput[]): WorkloadOptimizationReport {
  const lineResults = lines.map(optimizeWorkloadLine);

  const rawTotals = lineResults.reduce(
    (acc, item) => {
      acc.current += item.currentMonthlyCost;
      acc.optimized += item.optimizedMonthlyCost;
      acc.withMeterline += item.withMeterlineMonthlyCost;
      acc.downgrade += item.levers.downgrade;
      acc.routing += item.levers.routing;
      acc.caching += item.levers.caching;
      acc.batch += item.levers.batch;
      acc.meterline += item.levers.meterlineCommitted;
      return acc;
    },
    {
      current: 0,
      optimized: 0,
      withMeterline: 0,
      downgrade: 0,
      routing: 0,
      caching: 0,
      batch: 0,
      meterline: 0,
    }
  );

  const currentMonthlyCost = roundUsd(rawTotals.current);
  const optimizedMonthlyCost = roundUsd(rawTotals.optimized);
  const withMeterlineMonthlyCost = roundUsd(rawTotals.withMeterline);
  const monthlySavings = roundUsd(Math.max(0, currentMonthlyCost - optimizedMonthlyCost));
  const annualSavings = roundUsd(monthlySavings * 12);
  const meterlineAdditionalMonthlySavings = roundUsd(
    Math.max(0, optimizedMonthlyCost - withMeterlineMonthlyCost)
  );
  const meterlineTotalMonthlySavings = roundUsd(
    Math.max(0, currentMonthlyCost - withMeterlineMonthlyCost)
  );
  const meterlineTotalAnnualSavings = roundUsd(meterlineTotalMonthlySavings * 12);
  const savingsPercent =
    currentMonthlyCost > 0 ? Math.round((monthlySavings / currentMonthlyCost) * 1000) / 10 : 0;

  let savingsBand: 'high' | 'moderate' | 'minimal' = 'moderate';
  if (monthlySavings >= 1000) {
    savingsBand = 'high';
  } else if (monthlySavings < 50) {
    savingsBand = 'minimal';
  }

  return {
    lines: lineResults,
    totals: {
      currentMonthlyCost,
      optimizedMonthlyCost,
      withMeterlineMonthlyCost,
      monthlySavings,
      annualSavings,
      meterlineAdditionalMonthlySavings,
      meterlineTotalMonthlySavings,
      meterlineTotalAnnualSavings,
      savingsPercent,
      levers: {
        downgrade: roundUsd(rawTotals.downgrade),
        routing: roundUsd(rawTotals.routing),
        caching: roundUsd(rawTotals.caching),
        batch: roundUsd(rawTotals.batch),
        meterlineCommitted: roundUsd(rawTotals.meterline),
      },
    },
    savingsBand,
    leverOrderExplanation: LEVER_ORDER_EXPLANATION,
  };
}
