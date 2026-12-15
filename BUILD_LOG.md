# Build Log

## Day 1 — 2026-12-15
**Hours worked:** 3.5
**Shipped today:**
- Named the product **TokenTrim (by Meterline)** and initialized the Next.js 16 + TypeScript + Tailwind CSS + Vitest repository in `tokentrim`.
- Verified live December 2026 API pricing, caching rules, and batch/off-peak discounts across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq) and documented every rate in `PRICING_SOURCES.md` and task quality tiers in `MODEL_TIERS.md`.
- Implemented the deterministic cost engine (`src/lib/cost-engine.ts`) with strict sequential lever evaluation (downgrade -> complexity routing -> prompt caching -> batch/off-peak -> Meterline 20% committed capacity) so levers never double-count.
- Added 8 Vitest unit tests (`src/lib/__tests__/cost-engine.test.ts`), `TESTS.md`, and `.github/workflows/ci.yml` running lint, typecheck, and tests on push to `main`.
**Learned:**
- Gemini 4's implicit context caching only activates above a 4,096-token prefix, and Anthropic's 5-min cache write incurs a `1.25x` input rate, whereas Groq open-weight Llama endpoints have no batch or caching discount. Modeling those provider-specific rules deterministically avoids misleading "one-size-fits-all" savings estimates.
- Selecting the winning downgrade candidate by post-lever cost (within candidates whose list cost doesn't exceed the current model) ensures every single lever stays non-negative and `C0 - sum(levers) == optimizedMonthlyCost` holds strictly.
**Stuck on:**
- None on Day 1; external accounts (Supabase DB, Resend, Gemini API key, GitHub remote, Vercel project) will be wired in Days 2–4.
**Tomorrow:**
- Build the workload input form (multi-line editor, localStorage persistence across reloads) and the Plain-English Gemini Flash intake endpoint (`/api/intake`) with strict Zod schema validation, inferred-field markers, rate/cost guards, and manual fallback.
