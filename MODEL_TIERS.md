# Model Quality Tiers by Task Type

TokenTrim maps every model into one of four task-specific placements:
- **`frontier`**: Top-tier reasoning, instruction adherence, and complex coding/agentic reliability. Eligible for `"Must stay frontier"`, `"Good enough is fine"`, and `"Cheapest that works"`.
- **`strong`**: High reliability for production workloads with slight trade-offs on the hardest edge-case reasoning. Eligible for `"Good enough is fine"` and `"Cheapest that works"`.
- **`efficient`**: Fast, low-cost tier suitable for bounded tasks or high-volume routing. Eligible for `"Cheapest that works"` (and as the target for complexity routing on routine requests).
- **`not_recommended`**: Excluded from recommendations for that task type due to failure risk (e.g., 3B/8B models on multi-step tool calling).

## Benchmark & Evaluation Sources
1. **Artificial Analysis Intelligence Index** (composite coding, reasoning, knowledge, speed, price): https://artificialanalysis.ai/leaderboards/models
2. **LMArena / Agent Arena Coding & Agent Benchmarks**: https://lmarena.ai/ (and https://arena.ai/)
3. **Vals.ai / SWE-bench Pro Agentic Evaluations**: https://www.vals.ai/
4. **Provider Model Cards & Capabilities Docs**:
   - OpenAI Models: https://platform.openai.com/docs/models
   - Anthropic Claude Models: https://docs.anthropic.com/en/docs/about-claude/models
   - Google Gemini Models: https://ai.google.dev/gemini-api/docs/models
   - Mistral Models: https://docs.mistral.ai/getting-started/models/models_overview/
   - DeepSeek API Docs: https://api-docs.deepseek.com/
   - Groq Supported Models: https://console.groq.com/docs/supported-models

## Tier Matrix

| Model | Chat | Classification / Extraction | Summarisation | Code Generation | RAG / Q&A | Agentic / Multi-step |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier |
| **Claude Opus 5.5** | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier |
| **Gemini 4 Carbon** | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier |
| **Gemini 4 Neon** | Frontier | Frontier | Frontier | Strong | Frontier | Strong |
| **GPT-6.2 Sol** | Strong | Frontier | Frontier | Strong | Strong | Strong |
| **Claude Sonnet 5.5** | Strong | Frontier | Frontier | Strong | Strong | Strong |
| **Gemini 4 Hydrogen** | Strong | Frontier | Frontier | Strong | Strong | Strong |
| **DeepSeek V4 Pro** | Strong | Frontier | Frontier | Frontier | Strong | Strong |
| **Mistral Large 4** | Strong | Frontier | Frontier | Strong | Strong | Strong |
| **DeepSeek R1** | Strong | Strong | Strong | Strong | Strong | Strong |
| **Llama 4 Maverick (Groq)** | Strong | Frontier | Strong | Strong | Strong | Strong |
| **DeepSeek V4.1 Flash** | Strong | Frontier | Strong | Strong | Strong | Efficient |
| **GPT-6 Luna** | Efficient | Strong | Efficient | Efficient | Efficient | Efficient |
| **Claude Haiku 5.5** | Efficient | Strong | Efficient | Efficient | Efficient | Efficient |
| **Gemini 3.1 Flash-Lite** | Efficient | Strong | Efficient | Efficient | Efficient | Efficient |
| **Mistral Small 4** | Efficient | Strong | Efficient | Efficient | Efficient | Efficient |
| **Llama 4 Scout (Groq)** | Efficient | Strong | Efficient | Efficient | Efficient | Efficient |
| **Llama 3.1 8B Instant** | Efficient | Efficient | Efficient | Not Rec. | Efficient | Not Rec. |
| **Ministral 3 (3B)** | Not Rec. | Efficient | Efficient | Not Rec. | Not Rec. | Not Rec. |

## Where Engineering Judgment Was Applied
1. **Task saturation on Classification/Extraction & Summarisation**: Modern mid-tier and flagship-open models (`GPT-6.2 Sol`, `Claude Sonnet 5.5`, `Gemini 4 Hydrogen`, `Mistral Large 4`, `DeepSeek V4.1 Flash`, `Llama 4 Maverick`) score within noise of top frontier flagships on structured schema extraction and summarization in provider evals, so we classify them as `frontier` for those bounded tasks rather than forcing teams to pay `$8/$40` (`GPT-6.3 Astra`) rates.
2. **Conservative gating on `code_generation` and `agentic_multi_step`**: Although `Llama 3.1 8B Instant` and `Ministral 3 (3B)` are ultra-cheap, small parameter counts exhibit higher tool-call syntax errors and multi-file drift in agentic benchmarks (Vals.ai / Agent Arena). Both are marked `not_recommended` for code generation and agentic workflows so `"Cheapest that works"` actually works in production.
3. **DeepSeek V4 Pro in `code_generation`**: Placed in `frontier` for code generation based on Vals.ai / SWE-bench evaluations showing V4 Pro matching commercial frontier coding accuracy at a fraction of the cost, while kept at `strong` for open-ended chat and agentic orchestration where Claude Opus 5.5 and GPT-6.3 Astra retain an edge on Agent Arena.
4. **Routing split assumptions (`EASY_ROUTING_SHARES`)**: Because benchmarks measure per-prompt capability rather than traffic skew, we used conservative operational defaults (`50%` classification, `40%` summarisation, `35%` chat & RAG, `25%` codegen, `20%` agentic) for how much traffic a router can offload without quality regressions.
