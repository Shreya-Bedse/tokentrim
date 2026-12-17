# Build Log

## Day 1 — 2026-12-15
**Hours worked:** 6.5
**Shipped today:**
- Named the product **TokenTrim (by Meterline)** and initialized the Next.js 16 + TypeScript + Tailwind CSS + Vitest repository in `tokentrim`.
- Verified live December 2026 API pricing, caching rules, and batch/off-peak discounts across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq) in `PRICING_SOURCES.md` and task quality tiers in `MODEL_TIERS.md`.
- Implemented the deterministic cost engine (`src/lib/cost-engine.ts`) with strict sequential lever evaluation (`Downgrade -> Routing -> Caching -> Batch -> Meterline 20%`).
- Built `/api/intake` with Gemini Flash structured JSON parsing, Zod schema validation (`src/lib/intake-schema.ts`), IP rate limiting, hard `$4.50/day` spend circuit breaker (`src/lib/rate-limit.ts`), and manual fallback.
- Built Supabase PostgreSQL schema (`supabase/schema.sql`), `src/lib/db.ts` (with local dev fallback and PII isolation), `POST /api/reports`, `GET /api/reports/[id]`, `POST /api/leads`, and Resend transactional email (`src/lib/email.ts`).
- Built the complete frontend (`WorkloadCalculator`, `ResultsView`, `LeadCaptureCard`, `LandingSections`), public `/r/[id]` share route, and dynamic `next/og` Open Graph PNG card (`/r/[id]/opengraph-image.tsx`).
- Added 13 Vitest tests across `cost-engine.test.ts` and `intake-and-guards.test.ts`, `.github/workflows/ci.yml`, and all engineering & entrepreneurial docs (`README.md`, `ARCHITECTURE.md`, `PROMPTS.md`, `TESTS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`, `RETRO.md`).
**Learned:**
- Keeping `reports` and `leads` in separate tables prevents PII exposure on public `/r/[id]` links by design, and filtering downgrade candidates by `listCost <= currentCost` guarantees non-negative levers even when comparing cached vs non-cached providers.
- `vitest` v5 requires `vite` installed explicitly and `.mts` config to avoid CJS/ESM loader warnings.
**Stuck on:**
- Need to wire live `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY`, deploy to Vercel, run Lighthouse mobile audit, and conduct 3 real customer interviews for `CUSTOMER_CONVERSATIONS.md`.
**Tomorrow:**
- Connect live Supabase + Gemini + Resend keys, test end-to-end AI intake & transactional emails, and schedule/run the first customer conversation.

<!-- Add Day 2 through Day 6 entries below in this exact format as you iterate, test, interview users, and deploy across the week:
## Day 2 — 2026-12-16
**Hours worked:** ...
**Shipped today:** ...
**Learned:** ...
**Stuck on:** ...
**Tomorrow:** ...
-->
## Day 2 — 2026-12-16
**Hours worked:**  [Your actual hours]

**Shipped today:**
- Configured Supabase.
- Configured Resend email service.
- Tested the application locally.
- Worked on external service integration.

**Learned:**
- How Supabase database configuration works.
- How transactional email delivery works.

**Stuck on:**
- Resolving email sender configuration.

**Tomorrow:**
- Test AI parsing and cost calculations.