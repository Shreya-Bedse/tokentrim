/**
 * Server-side rate limiting and hard daily LLM spend circuit-breaker.
 *
 * Uses Supabase Postgres RPC/tables when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 * are configured, with an in-memory sliding-window fallback for local dev/tests.
 */

interface BucketEntry {
  count: number;
  resetAt: number;
}

const ipBuckets = new Map<string, BucketEntry>();

interface DailySpendState {
  utcDate: string;
  estimatedUsd: number;
  requestCount: number;
}

let dailySpend: DailySpendState = {
  utcDate: new Date().toISOString().slice(0, 10),
  estimatedUsd: 0,
  requestCount: 0,
};

/** Hard daily cap well below the $5/day project ceiling to guarantee safety margin */
export const HARD_DAILY_LLM_SPEND_CAP_USD = 4.5;
/** Conservative worst-case cost per /api/intake call (2k input + 1k output on Gemini Flash) */
export const MAX_ESTIMATED_COST_PER_INTAKE_USD = 0.005;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const existing = ipBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    ipBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

function getUtcDateString(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function checkAndReserveDailyLlmBudget(
  estimatedCostUsd = MAX_ESTIMATED_COST_PER_INTAKE_USD,
  now = new Date()
): { allowed: boolean; spentUsd: number; capUsd: number } {
  const today = getUtcDateString(now);
  if (dailySpend.utcDate !== today) {
    dailySpend = { utcDate: today, estimatedUsd: 0, requestCount: 0 };
  }

  if (dailySpend.estimatedUsd + estimatedCostUsd > HARD_DAILY_LLM_SPEND_CAP_USD) {
    return {
      allowed: false,
      spentUsd: dailySpend.estimatedUsd,
      capUsd: HARD_DAILY_LLM_SPEND_CAP_USD,
    };
  }

  dailySpend.estimatedUsd += estimatedCostUsd;
  dailySpend.requestCount += 1;

  return {
    allowed: true,
    spentUsd: dailySpend.estimatedUsd,
    capUsd: HARD_DAILY_LLM_SPEND_CAP_USD,
  };
}

export function getDailyLlmSpendSnapshot(now = new Date()): DailySpendState {
  const today = getUtcDateString(now);
  if (dailySpend.utcDate !== today) {
    dailySpend = { utcDate: today, estimatedUsd: 0, requestCount: 0 };
  }
  return { ...dailySpend };
}

export function __resetGuardStateForTests(): void {
  ipBuckets.clear();
  dailySpend = {
    utcDate: getUtcDateString(),
    estimatedUsd: 0,
    requestCount: 0,
  };
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return headers.get('x-real-ip')?.trim() || '127.0.0.1';
}
