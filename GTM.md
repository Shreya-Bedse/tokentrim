# Go-To-Market Plan — TokenTrim by Meterline

## Exact Target User
**VP of Engineering, Head of AI, or Technical Co-founder at a Seed-to-Series-B B2B SaaS company** (10–60 employees) whose product relies on LLM APIs in production and whose monthly OpenAI/Anthropic bill sits between **$2,500 and $25,000/month**.

## The Moment They Need This Tool
They just opened their monthly cloud/LLM invoice or weekly board-prep P&L and realized LLM inference COGS grew 35–50% faster than revenue—often triggered by launching a new RAG feature, onboarding a large customer, or adding an agentic workflow still hardcoded to flagship models (`GPT-6.3 Astra` or `Claude Opus 5.5`). That evening, they search Google or ask peers: *"how to reduce OpenAI API bill"*, *"prompt caching vs model routing savings"*, or *"when to switch from Opus to Sonnet/Flash"*.

## Where They Spend Time Online
- **Hacker News** (`news.ycombinator.com` — Show HN threads on AI infra and unit economics)
- **X (Twitter)** AI engineering lists (infra builders, LangChain/Vercel AI SDK maintainers, FinOps founders)
- **Communities & Discords**: Latent Space Discord, MLOps Community Slack, r/LocalLLaMA, AI Engineer Slack, and YC/founder Slack channels
- **Newsletters**: *The Pragmatic Engineer*, *Latent Space*, *Import AI*, and *Ben's Bites*

## Getting the First 100 Users in 30 Days ($0 Paid Budget)
1. **Days 1–7 — "Show HN" + Founder Audit Threads (Target: 40 users)**: Publish a technical post titled *"Show HN: Why most LLM cost calculators double-count savings (and a free tool that doesn't)"*, walking through Gemini's 4,096-token cache floor, Anthropic's 1.25x cache write cost, and sequential lever math. Reply in-thread with custom audits for commenters who paste their stack.
2. **Days 8–15 — Cold Stack Teardowns on X & LinkedIn (Target: 25 users)**: Run 10 public, anonymized teardowns of common SaaS AI patterns (support bots, PR reviewers, ticket taggers) with TokenTrim's shareable `/r/[id]` OG cards showing exact dollar savings.
3. **Days 16–22 — Community & Open-Source Integration (Target: 20 users)**: Post helpful cost-audit guides in MLOps Community Slack and Latent Space Discord (`#llm-ops` / `#cost-optimization`), plus open a PR/link from a lightweight open-source "LLM Pricing & Tier Cheat Sheet" GitHub repo.
4. **Days 23–30 — Direct Warm Outreach to High-Spend Builders (Target: 15 users)**: Message 30 recently funded Seed/Series A CTOs whose product changelogs mention AI agents or document extraction, offering a 60-second self-serve cost check instead of a sales pitch.

## One Distribution Channel Only Meterline Can Use
**Meterline's existing invoice & gateway telemetry benchmark reports**: Because Meterline already routes traffic and purchases committed capacity across labs, Meterline can publish a quarterly *"State of Production LLM Waste"* benchmark from anonymized aggregate routing splits (e.g., *"62% of enterprise classification calls still hit frontier models"*) and embed a one-click **"Check how your stack compares"** CTA pointing straight to TokenTrim—something no generic blog calculator can back with live routing data.

## What Good Week-1 Numbers Look Like
- **300+ unique visitors** from Show HN / X launch
- **120+ completed calculations** (40%+ visitor-to-calculation rate)
- **30+ saved/emailed reports** (25% report-to-email capture)
- **8–12 high-savings (`>$1,000/mo`) reports generated**, with **3–5 qualified Meterline routing calls booked**
