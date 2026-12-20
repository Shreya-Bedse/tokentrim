# TokenTrim (by Meterline)

**TokenTrim** is a free, zero-login LLM cost optimizer built for engineering leads and startup founders running production AI workloads across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and open-weight Llama models. Describe your workloads in plain English (or enter token volumes manually) to get an instant, non-double-counted breakdown of model downgrades, complexity routing, prompt caching, batch pricing, and Meterline committed-capacity savings, complete with a shareable public report URL.

-  **Live Deployed URL:** https://tokentrim-deployment.vercel.app/
-  **Demo Video:** [Watch TokenTrim Demo](https://drive.google.com/file/d/1sLU1C1fYuAXWUbIW_jU39Hu4I3hpRKkB/view?usp=sharing)

## Screenshots

### Homepage
![TokenTrim Homepage](screenshots/homepage.png)

### AI Intake / Workload Input
![TokenTrim Workload Input](screenshots/workload-input.png)

### Results Dashboard
![TokenTrim Results](screenshots/results.png)

### Email Confirmation
![TokenTrim Email Confirmation](screenshots/email-confirmation.png)

### Public Share Report
![TokenTrim Public Share Report](screenshots/public-share-report.png)

## Lighthouse Mobile Audit

TokenTrim was tested using Google Chrome Lighthouse in Mobile mode.

| Category | Score |
|---|---:|
| Performance | 99 |
| Accessibility | 96 |
| Best Practices | 100 |
| SEO | 100 |

All four categories achieved excellent scores.

![Lighthouse Mobile Audit](screenshots/lighthouse-mobile.png)

## Quick Start



### 1. Install & Run Locally
```bash
git clone https://github.com/Shreya-Bedse/tokentrim.git
cd tokentrim
npm install
cp .env.example .env.local
npm run dev
```
Open http://localhost:3000.

> Note: TokenTrim works out of the box even with no API keys configured — the plain-English AI box cleanly falls back to the manual form, and reports persist to `.tokentrim-local-db.json` in local dev.

### 2. Run Lint, Typecheck, Tests, and Production Build
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### 3. Supabase & Production Deployment (Vercel)
1. Create a Supabase project and execute [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
2. Push this repository to GitHub and import it into Vercel.
3. Add the environment variables below in Vercel Project Settings, then deploy.

### Environment Variables

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | For AI intake | Server-side Google Gemini Flash key for `/api/intake` |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash` |
| `SUPABASE_URL` | For prod DB | Supabase project REST URL |
| `SUPABASE_SERVICE_ROLE_KEY` | For prod DB | Server-only service role key (never exposed to client) |
| `RESEND_API_KEY` | For email | Transactional email delivery of report links |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address for Resend |

## Decisions (5 Key Trade-offs)

1. **Sequential lever math instead of independent discounts** — Multiplying downgrade, caching, and batch discounts separately double-counts savings on tokens that a model switch already eliminated. TokenTrim evaluates `Downgrade → Routing → Caching → Batch → Meterline 20%` sequentially, even though it produces smaller (more honest) headline numbers.
2. **Gemini Flash restricted strictly to intake parsing** — LLMs are great at turning `"40k chats/mo with a long system prompt"` into JSON fields, and bad at arithmetic. Keeping cost math 100% deterministic TypeScript eliminates hallucinated bills and keeps unit tests exact.
3. **Mandatory user review before calculation after AI intake** — Jumping straight from plain English to a dollar savings figure hides wrong token assumptions. Showing extracted fields with `Inferred` badges first builds user trust and surfaces estimation uncertainty before the user trusts the report.
4. **Separate `leads` and `reports` tables in Postgres** — Storing `email` and `company_name` in `leads` with a foreign key to `reports` (instead of columns on `reports`) makes it structurally impossible for `/r/[id]` or `GET /api/reports/[id]` to leak PII on a public link.
5. **Custom SVG/Tailwind bars instead of a client charting library** — Skipping Recharts/Chart.js removes ~120KB+ of client bundle JS, improves mobile Lighthouse Performance and TBT, and lets us pair every bar with native `role="progressbar"` accessibility attributes.



