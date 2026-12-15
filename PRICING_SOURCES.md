# Pricing Sources

All token prices below are in **USD per 1 million tokens (1M tokens)** and were verified on **2026-12-15**. They match the exact constants in `src/lib/models.ts`.

## OpenAI
- `gpt-6.3-astra` (Flagship): input `$8.00` / output `$40.00` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
- `gpt-6.2-sol` (Mid-tier): input `$2.00` / output `$10.00` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
- `gpt-6-luna` (Smallest): input `$0.10` / output `$0.50` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-15
- Prompt caching: `gpt-6.3-astra` cached read `$0.40`, `gpt-6.2-sol` cached read `$0.10`, `gpt-6-luna` cached read `$0.01` per 1M tokens (1.0x write rate, 1,024-token prefix minimum) — https://openai.com/api/pricing/ — checked 2026-12-15
- Batch API: 50% discount on input, cached input, and output tokens — https://openai.com/api/pricing/ — checked 2026-12-15

## Anthropic
- `claude-opus-5-5` (Flagship): input `$4.00` / output `$20.00` per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
- `claude-sonnet-5-5` (Mid-tier): input `$2.00` / output `$10.00` per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
- `claude-haiku-5-5` (Smallest, ≤100K prompt tier): input `$0.10` / output `$0.50` per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-15
- Prompt caching (5-min TTL): write `1.25x` base input (`$5.00` Opus / `$2.50` Sonnet / `$0.125` Haiku), read `$0.20` Opus / `$0.10` Sonnet / `$0.01` Haiku per 1M tokens (1,024-token prefix minimum) — https://www.anthropic.com/pricing — checked 2026-12-15
- Message Batches API: 50% discount on standard input, output, and cached tokens — https://www.anthropic.com/pricing — checked 2026-12-15

## Google (Gemini)
- `gemini-4-carbon` (Flagship): input `$4.00` / output `$20.00` per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- `gemini-4-neon` (Mid-tier): input `$3.00` / output `$15.00` per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- `gemini-4-hydrogen` (Efficiency Mid-tier): input `$1.50` / output `$7.50` per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- `gemini-3.1-flash-lite` (Smallest): input `$0.25` / output `$1.50` per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Context caching: 95% read discount on Gemini 4 (`$0.20` Carbon / `$0.15` Neon / `$0.075` Hydrogen) and 90% read discount on Flash-Lite (`$0.025`), implicit caching minimum prefix `4,096` tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Batch / Flex API: 50% discount on standard input and output tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15

## Mistral
- `mistral-large-4` (Flagship): input `$0.70` / output `$2.10` per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- `mistral-small-4` (Mid-tier): input `$0.15` / output `$0.60` per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- `ministral-3-3b` (Smallest): input `$0.10` / output `$0.10` per 1M tokens — https://mistral.ai/pricing — checked 2026-12-15
- Prompt caching: 90% cached read discount on Large 4 (`$0.07`) and Small 4 (`$0.015`); not modeled on Ministral 3 3B — https://mistral.ai/pricing — checked 2026-12-15
- Batch API: 50% discount for asynchronous batch jobs — https://mistral.ai/pricing — checked 2026-12-15

## DeepSeek
- `deepseek-v4-pro` (Flagship): standard/peak input `$1.32` / output `$3.96` per 1M tokens (off-peak `$0.66` / `$1.98`) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- `deepseek-reasoner` (Mid-tier / R1 legacy): input `$0.55` / output `$2.19` per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- `deepseek-flash` (Smallest / DeepSeek-V4.1-Flash): standard/peak input `$0.30` / output `$1.20` per 1M tokens (off-peak `$0.15` / `$0.60`) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Context caching (automatic): cache hit `$0.044` (V4 Pro peak), `$0.14` (R1), `$0.006` (Flash peak) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Off-peak / 24h-deferrable scheduling: DeepSeek V4 models drop 50% during off-peak UTC windows (10:00–01:00 UTC weekdays + all weekend), modeled as the batch/deferrable discount for V4 Pro and Flash — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15

## Groq (Open-Weight Llama)
- `llama-4-maverick` (`meta-llama/llama-4-maverick-17b-128e-instruct`, Flagship): input `$0.20` / output `$0.60` per 1M tokens — https://groq.com/pricing — checked 2026-12-15
- `llama-4-scout` (`meta-llama/llama-4-scout-17b-16e-instruct`, Mid-tier): input `$0.11` / output `$0.34` per 1M tokens — https://groq.com/pricing — checked 2026-12-15
- `llama-3.1-8b-instant` (Smallest): input `$0.05` / output `$0.08` per 1M tokens — https://groq.com/pricing and https://console.groq.com/docs/supported-models — checked 2026-12-15
- Prompt caching & Batch API: Not modeled on Groq serverless developer endpoints (`cachedInputPer1M: null`, `batchDiscount: 0`).
