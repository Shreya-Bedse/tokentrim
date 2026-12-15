# Automated Tests

Run all automated tests with:
```bash
npm test
```

## Test Inventory (13 Tests Across 2 Files)

### 1. `src/lib/__tests__/cost-engine.test.ts` (8 tests)
1. **Model catalog completeness**: Verifies all 6 required providers (`openai`, `anthropic`, `google`, `mistral`, `deepseek`, `groq`) include flagship, mid-tier, and smallest models.
2. **Baseline monthly list spend**: Verifies exact token math (`requests * tokens * price / 1M`) against `GPT-6.3 Astra` published rates.
3. **Non-double-counting lever invariant**: Proves `C0 - (downgrade + routing + caching + batch) == optimizedMonthlyCost` and verifies caching savings are computed on the post-downgrade model rather than the replaced flagship model.
4. **Quality requirement gating**: Verifies `must_stay_frontier` restricts replacements to frontier-tier models and `cheapest_that_works` does not invent redundant routing savings on top of an already-smallest model.
5. **Cache minimum thresholds & Anthropic write overhead**: Verifies Gemini 4 skips implicit caching below its 4,096-token prefix minimum and Anthropic's `1.25x` write multiplier scales accurately with request volume.
6. **Batch / off-peak capability awareness**: Verifies models without batch support (`groq` / `llama-3.1-8b-instant`) report `$0` batch savings even when `deferrableBatchShare = 1.0`.
7. **Already-efficient & minimal-savings honesty**: Verifies workloads already on low-cost models return `savingsBand: 'minimal'` and `alreadyEfficient: true` without fabricating savings.
8. **Meterline committed capacity & high-savings band**: Verifies Meterline's flat 20% discount applies *on top* of post-optimization list spend and multi-line workloads saving >$1,000/mo surface the `'high'` savings band.

### 2. `src/lib/__tests__/intake-and-guards.test.ts` (5 tests)
9. **Valid LLM intake schema & legacy alias normalization**: Verifies valid structured JSON passes `IntakeLLMResponseSchema` and `normalizeExtractedLines` maps unknown/legacy IDs (`gpt-4o-legacy`) to the provider's mid-tier model while flagging `modelId` as inferred.
10. **Malformed LLM output rejection**: Verifies missing arrays, empty `lines`, unknown providers, negative volumes, and out-of-range ratios (`> 1.0`) are rejected cleanly by Zod so `/api/intake` triggers manual fallback.
11. **Per-IP sliding-window rate limiting**: Verifies requests beyond threshold return `allowed: false` with `retryAfterSeconds` and reset cleanly after window expiration.
12. **Hard daily LLM spend circuit breaker (<$5/day)**: Verifies requests stop once cumulative UTC spend reaches the `$4.50` cap and reset on the next UTC day.
13. **Public report PII stripping**: Verifies `sanitizePublicReport` removes `email` and `companyName` fields before storage or `/r/[id]` serialization.
