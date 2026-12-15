# Architecture — TokenTrim (by Meterline)

## System Diagram

```mermaid
flowchart TD
    U["Visitor Browser (React + localStorage)"] -->|"1. Plain-English text (optional)"| AI["POST /api/intake (Next.js Route)"]
    AI -->|"IP rate limit + $4.50/day cap"| G["Google Gemini Flash API"]
    G -->|"JSON response"| Z["Zod Schema + Catalog Normalizer"]
    Z -->|"Extracted lines w/ Inferred badges"| U
    G -->|"Timeout / Error / Cap Hit"| FB["Manual Form Fallback"]
    FB --> U

    U -->|"2. Review/Edit + Calculate (0ms)"| CE["Deterministic Cost Engine (src/lib/cost-engine.ts)"]
    CE -->|"Results + Charts + Top-3 Options"| U

    U -->|"3. Get Share Link"| REP["POST /api/reports"]
    REP -->|"Re-computes server-side"| CE
    REP -->|"Public snapshot (no PII)"| DB_R[("Supabase: reports")]

    U -->|"4. Save & Email Report"| LEAD["POST /api/leads"]
    LEAD -->|"Stores PII separately"| DB_L[("Supabase: leads")]
    LEAD -->|"Transactional link email"| RES["Resend Email API"]

    V["Social / Link Visitor"] -->|"GET /r/[id]"| SSR["SSR Report Page + Dynamic OG Image (next/og)"]
    SSR --> DB_R
```

## Data Flow (Plain-English Input to Final Report)

1. **Client State & Persistence**: Workload lines and the plain-English description live in React state synced to `localStorage` (`tokentrim:workload:v1`) so accidental reloads never lose form progress.
2. **Optional AI Intake (`POST /api/intake`)**:
   - Validates input length (`<= 2,000` chars) and checks per-IP hourly rate limits (`12/hr`) + daily USD spend budget (`$4.50/day` hard ceiling).
   - Calls Gemini Flash server-side with `responseMimeType: "application/json"` and a 12-second `AbortController` timeout.
   - Parses and validates output against `IntakeLLMResponseSchema` (Zod) and maps unknown/legacy model aliases via `normalizeExtractedLines`.
   - Returns structured lines + `inferredFields[]` to the browser for **human review before calculation**. Any failure sets `fallbackToManual: true` and keeps the manual editor fully operational.
3. **Deterministic Cost Calculation (`src/lib/cost-engine.ts`)**:
   - Runs client-side for instant UI updates and is re-executed server-side inside `POST /api/reports` and `POST /api/leads` so saved/shared numbers can never be spoofed by a modified client payload.
   - Evaluates levers strictly in sequence: `Downgrade → Routing → Caching → Batch/Off-Peak → Meterline 20% Committed Capacity`.
4. **Lead Capture & Public Sharing**:
   - `POST /api/reports` stores anonymized workload inputs and computed results in `reports` (no email/company columns) and returns `/r/[id]`.
   - `POST /api/leads` writes `email`, `company_name`, `role`, `monthly_spend_band`, `alert_opt_in`, and `requested_call` to `leads`, then triggers a Resend email linking to `/r/[id]`.
   - `GET /r/[id]` renders SSR HTML with `generateMetadata` Twitter/OG tags and a dynamically generated `1200x630` PNG card via `/r/[id]/opengraph-image.tsx`.

## Why This Stack

- **Next.js (App Router) + TypeScript**: Single codebase for the interactive calculator, server-side secret isolation (`/api/intake`, `/api/leads`), SSR public `/r/[id]` pages for SEO/link previews, and built-in `next/og` image generation without managing a separate worker or screenshot service.
- **Tailwind CSS**: Zero-runtime CSS utility generation keeps mobile Lighthouse Performance high and makes responsive layout + WCAG contrast easy to verify.
- **Supabase (PostgreSQL)**: Clean relational separation between `reports` and `leads` with PostgREST over `fetch`, requiring zero heavy client ORM bundles in serverless functions.
- **Google Gemini Flash**: Low latency and low cost per extraction (`~$0.0005` typical call), with native JSON response mode.

## Bounding LLM Cost and Latency

- **Hard `$5/day` Protection**: `checkAndReserveDailyLlmBudget` enforces a `$4.50/day` UTC circuit breaker (`HARD_DAILY_LLM_SPEND_CAP_USD = 4.5`) using a conservative `$0.005` worst-case reservation per call (`<= 900` requests/day max), plus a Google Cloud billing cap on the project key.
- **Per-IP Rate Limiting & Input Bounds**: `12` intake calls/hour/IP, `2,000`-char max input, `1,200` `maxOutputTokens`.
- **Bounded Latency**: `12s` `AbortController` timeout on the upstream Gemini `fetch` with immediate fallback to the manual form.
- **Zero-LLM Fallback**: If `GEMINI_API_KEY` is unset, rate-limited, or over budget, the rest of the app (manual form, cost engine, lead capture, sharing) continues working at 100%.

## Scaling to 10,000 Reports a Day

To handle 10,000 reports/day (~7 reports/min average, ~50–100/min peak spikes):
1. **Distributed Rate Limiting & Daily Spend Counter**: Move the in-memory `ipBuckets` and `dailySpend` state to **Upstash Redis** (atomic `INCR` + `EXPIRE`) or a Supabase Postgres atomic RPC (`UPDATE daily_budget SET spent = spent + $1 WHERE date = CURRENT_DATE AND spent + $1 <= 4.50`) so serverless cold starts share one global counter.
2. **Cache Identical / Common Plain-English Presets**: Hash normalized intake descriptions in Redis (TTL 24h) so repeated clicks on examples or common patterns cost `$0` and return in `<10ms`.
3. **CDN Caching on `/r/[id]` & OG Images**: Add `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` on immutable report pages and OG PNG responses so viral X/HN shares hit edge CDN instead of Postgres or Node `ImageResponse` rendering.
4. **Async Email Queue**: Offload Resend calls to a lightweight queue (Inngest / QStash / Supabase pg_cron) with retries so upstream email latency never slows `POST /api/leads`.
