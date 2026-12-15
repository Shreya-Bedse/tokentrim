# Product Metrics — TokenTrim by Meterline

## North Star Metric
**Qualified High-Savings Reports Captured per Week** (number of unique users per week who complete a calculation showing `> $1,000/month` in savings AND submit their work email or book a Meterline review).

**Why this metric (and not DAU):** Teams audit their LLM bill once a quarter or right after a pricing spike—never daily. Optimizing for DAU would encourage gimmicks; optimizing for high-savings reports captured directly measures whether TokenTrim attracts Meterline's real ICP and convinces them the math is trustworthy enough to share an email.

## 3 Input Metrics That Drive the North Star
1. **Workload Completion Rate (`% of landing visitors who reach Results`)**: Measures friction in the Plain-English intake vs manual form. If visitors bounce before clicking Calculate, token-count anxiety or AI parser latency is blocking them.
2. **Share Loop K-Factor (`Public /r/[id] views that start a new calculation`)**: Measures whether the results card and dynamic OG image are compelling enough for engineers to paste into Slack/X and pull teammates or peers into auditing their own stacks.
3. **Post-Results Email Conversion Rate (`% of >$1k/mo reports that capture a work email`)**: Measures trust in our pricing accuracy and whether the Meterline 20% committed-capacity value prop resonates after seeing the breakdown.

## What We Would Instrument First
Before adding heatmaps or complex funnels, instrument **4 server/client events** (privacy-safe, zero prompt text logged):
1. `intake_parsed` (`status: success | fallback | rate_limited`, `latency_ms`, `line_count`)
2. `report_calculated` (`savings_band: high | moderate | minimal`, `line_count`, `used_ai_intake: boolean`)
3. `report_shared` (`source: copy_link_button | lead_form`)
4. `lead_submitted` (`savings_band`, `requested_call: boolean`, `alert_opt_in: boolean`)

## What Number Would Make Us Change Direction
- **If `report_calculated -> lead_submitted` on `>$1k/mo` reports stays below `8%` after 200 calculations**: Engineers don't trust the savings numbers or don't believe Meterline can capture them without breaking quality. We would pivot from static tier tables to adding a **Live Spot-Check** (side-by-side output preview on 1 real prompt) so engineers can verify quality before leaving their email.
- **If `intake_parsed` fallback/error rate exceeds `15%`** or fails to beat manual-form completion rates: Drop the free-text box from the hero and replace it with 1-click architecture templates ("RAG Bot", "Support Copilot", "Nightly Classifier").
