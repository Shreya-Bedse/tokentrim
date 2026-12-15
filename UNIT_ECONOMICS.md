# Unit Economics — TokenTrim by Meterline

## What a Converted Customer Is Worth to Meterline
Meterline's core business has two revenue streams: committed-use API capacity arbitrage (buying bulk capacity at ~28–32% off list and reselling at a 20% discount to customers) plus routing gateway margin when shifting easy requests to lower-cost models.

**Baseline Target Customer Assumptions:**
- **Average pre-optimization LLM spend**: `$8,000/month` (`$96,000/year`)
- **Spend after DIY optimization (downgrade + routing + caching + batch)**: `~$3,600/month` (`$43,200/year`)
- **Meterline customer bill (20% off optimized list)**: `~$2,880/month` (`$34,560/year` GMV)
- **Meterline net gross margin**: `~12%` of customer spend (`8–10%` wholesale-vs-retail capacity spread + `2–4%` automated routing/cache optimization fee) = **`$345/month` gross profit** (`$4,147/year`)
- **Average customer retention / lifetime**: `24 months` (switching an API gateway once integrated into prod is sticky; ~4% monthly churn)
- **Customer Lifetime Value (LTV)**: `$345 × 24 = $8,280` gross profit per converted customer (conservative; ignores organic token volume expansion over time).

## Customer Acquisition Cost (CAC) by GTM Channel

| Channel | Upfront Cost (30d) | Estimated Customers | Direct CAC | Fully Loaded CAC (w/ Founder & Sales Time) |
| :--- | :--- | :--- | :--- | :--- |
| **Show HN & Technical Blog** | `$0` cash (`12 hrs` eng time @ `$75/hr` = `$900`) | `2` customers | `$0` | `$450` |
| **X / LinkedIn Stack Teardowns** | `$0` cash (`10 hrs` = `$750`) | `1` customer | `$0` | `$750` |
| **Community Slack/Discord + GH Repo** | `$0` cash (`8 hrs` = `$600`) | `1` customer | `$0` | `$600` |
| **Meterline Benchmark Report CTA** | `$500` design/data (`6 hrs` = `$450`) | `2` customers | `$250` | `$475` |
| **Outbound to Seed/Series A CTOs** | `$0` cash (`10 hrs` = `$750`) | `1` customer | `$0` | `$750` |

Plus variable tool overhead: Gemini Flash intake (`~$0.0005/parse`), Supabase + Resend (`~$45/month` fixed), plus `~1 hour` AE/founder sales-call time per booked call (`$100/call`). Blended CAC across all channels + sales time sits around **`$750–$950`**—yielding an **LTV : CAC ratio of ~9:1 to 11:1** and a **CAC payback period under 3 months**.

## Required Conversion Rates to Be Profitable
Assuming `$500/month` in fixed infra + content maintenance and `$100` sales-call cost per booked call:
- **1,000 monthly calculator runs** -> `25%` capture email (`250` saved reports)
- `20%` of saved reports qualify as high-savings (`>$1,000/mo` = `50` high-intent leads)
- `25%` of high-savings leads book a call (`12.5` calls/mo -> `$1,250` call cost)
- `20%` of calls convert to paying Meterline customers (`2.5` new customers/month)
- **End-to-end report-to-paid conversion**: `0.25%` (`2.5 / 1,000` reports) generates **`$862/month` in new MRR** (`$10,350` annualized GP) vs `$1,750/month` total acquisition cost—paying back in **2.0 months**. Even at half that conversion (`0.125%`), LTV:CAC stays >5:1.

## What Would Have to Be True to Drive $1M ARR in 18 Months
Note the distinction between gross ARR (`$1M` customer API spend) and net revenue ARR (`$1M` Meterline gross profit):
- **If `$1M` Gross Contracted ARR (`~$83.3k/mo` customer spend)**: At `$2,880/mo` average Meterline spend, we need **`29` active customers** (`~1.6` new customers/month over 18 months). With `0.25%` report-to-customer conversion, TokenTrim only needs **`~650` completed reports/month**—completely achievable with organic SEO, Show HN waves, and viral `/r/[id]` sharing.
- **If `$1M` Net Margin ARR (`~$83.3k/mo` Meterline gross profit)**: At `$345/mo` GP per customer, we need **`242` active customers** (`~14` net new customers/month). That requires: (1) average customer spend moving up-market to `$15k+/mo` (cutting required customers to `~95`), (2) **`4,000–5,500` completed reports/month** driven by programmatic SEO ("GPT-6.3 vs Claude Opus 5.5 cost calculator") and `/r/[id]` share loops (`k-factor >= 0.25`), and (3) a self-serve Meterline gateway onboarding flow so `<$5k/mo` teams convert without a 1:1 sales call.
