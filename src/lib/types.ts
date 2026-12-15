export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'mistral'
  | 'deepseek'
  | 'groq';

export type ModelTierRole = 'flagship' | 'mid' | 'smallest';

export type TaskType =
  | 'chat'
  | 'classification_extraction'
  | 'summarisation'
  | 'code_generation'
  | 'rag_qa'
  | 'agentic_multi_step';

export type QualityRequirement =
  | 'must_stay_frontier'
  | 'good_enough'
  | 'cheapest_that_works';

export type TaskQualityTier = 'frontier' | 'strong' | 'efficient' | 'not_recommended';

export interface ModelSpec {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  role: ModelTierRole;
  /** USD per 1M input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M cached input read tokens, or null if unsupported */
  cachedInputPer1M: number | null;
  /** Multiplier on inputPer1M for cache writes (e.g., 1.25 for Anthropic 5m TTL, 1.0 for implicit/auto) */
  cacheWriteMultiplier: number;
  /** Minimum prompt prefix tokens required for caching to trigger */
  minCacheTokens: number;
  /** Batch / off-peak discount fraction (e.g., 0.5 for 50% off) */
  batchDiscount: number;
  /** Short label explaining batch/off-peak mechanism if batchDiscount > 0 */
  batchLabel: string | null;
  contextWindow: number;
  /** Quality placement per task type (grounded in MODEL_TIERS.md) */
  taskTiers: Record<TaskType, TaskQualityTier>;
  /** Concise note explaining strengths/trade-offs for comparisons */
  tradeoffNote: string;
  /** Official pricing URL */
  pricingUrl: string;
}

export interface WorkloadLineInput {
  id: string;
  name: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that form a repeated prefix (0 to 1) */
  repeatedPrefixShare: number;
  /** Share of requests that can wait up to 24 hours (0 to 1) */
  deferrableBatchShare: number;
  /** Optional metadata from AI intake */
  inferredFields?: string[];
}

export interface ModelOptionComparison {
  model: ModelSpec;
  qualityTier: TaskQualityTier;
  monthlyListCost: number;
  /** Monthly cost after applying this line's caching & batch capabilities on this model */
  monthlyLeveragedCost: number;
  monthlySavingsVsCurrent: number;
  tradeoffSummary: string;
  isCurrent: boolean;
  isRecommended: boolean;
}

export interface LeverBreakdown {
  downgrade: number;
  routing: number;
  caching: number;
  batch: number;
  meterlineCommitted: number;
}

export interface LineOptimizationResult {
  lineId: string;
  lineName: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routingSmallModel: ModelSpec | null;
  routingEasyShare: number;
  currentMonthlyCost: number;
  /** Monthly spend after downgrade + routing + caching + batch (list prices) */
  optimizedMonthlyCost: number;
  /** Monthly spend after Meterline's flat 20% committed capacity discount */
  withMeterlineMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  levers: LeverBreakdown;
  oneSentenceReason: string;
  notes: string[];
  topThreeOptions: ModelOptionComparison[];
  alreadyEfficient: boolean;
}

export interface WorkloadOptimizationReport {
  lines: LineOptimizationResult[];
  totals: {
    currentMonthlyCost: number;
    optimizedMonthlyCost: number;
    withMeterlineMonthlyCost: number;
    monthlySavings: number;
    annualSavings: number;
    meterlineAdditionalMonthlySavings: number;
    meterlineTotalMonthlySavings: number;
    meterlineTotalAnnualSavings: number;
    savingsPercent: number;
    levers: LeverBreakdown;
  };
  /** High-savings (> $1,000/mo), moderate ($50-$1,000/mo), or low/efficient (< $50/mo) */
  savingsBand: 'high' | 'moderate' | 'minimal';
  /** Documents exact order in which levers were evaluated */
  leverOrderExplanation: string[];
}
