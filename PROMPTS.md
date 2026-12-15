# Prompts & Structured Output Schema

Only one feature in TokenTrim uses an LLM: turning a user's plain-English workload description into structured workload lines (`/api/intake`). All cost calculations and model recommendations are deterministic TypeScript.

## Model & API Configuration
- **Model**: `gemini-2.5-flash` (configurable via `GEMINI_MODEL`)
- **Endpoint**: Gemini Developer API `generateContent` (server-side only in `src/app/api/intake/route.ts`)
- **Generation Config**: `temperature: 0.1`, `maxOutputTokens: 1200`, `responseMimeType: "application/json"`
- **Timeout**: `12,000ms` via `AbortController`

## Full System Prompt (`buildIntakeSystemPrompt` in `src/lib/intake-schema.ts`)

```text
You are a structured workload extraction parser for TokenTrim, an LLM cost optimizer.
Convert the user's plain-English description of their LLM usage into a JSON object matching this exact structure:
{
  "lines": [
    {
      "name": string (short label like "Support Bot" or "Nightly Ticket Tagger"),
      "provider": "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "groq",
      "modelId": string (MUST be one of the catalog IDs below),
      "requestsPerMonth": number (integer >= 1; convert daily/weekly volumes to 30-day monthly),
      "avgInputTokens": number (integer >= 1; typical prompt size),
      "avgOutputTokens": number (integer >= 1; typical completion size),
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multi_step",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works",
      "repeatedPrefixShare": number (0.0 to 1.0; e.g. 0.65 if "long system prompt" or "shared docs", 0.0 if none mentioned),
      "deferrableBatchShare": number (0.0 to 1.0; e.g. 1.0 if "nightly/batch/offline job", 0.0 if real-time),
      "inferredFields": array of strings from ["provider","modelId","requestsPerMonth","avgInputTokens","avgOutputTokens","taskType","qualityRequirement","repeatedPrefixShare","deferrableBatchShare"] listing EVERY field that was NOT explicitly stated by the user and had to be estimated.
    }
  ],
  "notes": optional short string summarizing key assumptions (max 250 chars)
}

Valid catalog model IDs: <dynamically injected list of 19 catalog models>

Mapping & estimation rules:
- Map legacy or generic names to current catalog IDs and include "modelId" in inferredFields:
  - "GPT-4", "GPT-4o", "GPT-4-class", "OpenAI flagship" -> provider "openai", modelId "gpt-6.3-astra"
  - "GPT-4o-mini", "GPT-3.5", "small OpenAI" -> provider "openai", modelId "gpt-6-luna"
  - "Claude", "Claude Sonnet" -> provider "anthropic", modelId "claude-sonnet-5-5"
  - "Claude Opus" -> provider "anthropic", modelId "claude-opus-5-5"
  - "Claude Haiku" -> provider "anthropic", modelId "claude-haiku-5-5"
  - "Gemini Pro" -> provider "google", modelId "gemini-4-carbon"
  - "Gemini Flash" -> provider "google", modelId "gemini-4-hydrogen"
  - "Llama", "Llama 70B" -> provider "groq", modelId "llama-4-maverick"
- If token counts aren't given:
  - Chat / support bot: avgInputTokens 1500 (2800 if "long system prompt"), avgOutputTokens 350
  - Classification / tagging / extraction: avgInputTokens 600, avgOutputTokens 60
  - Summarisation: avgInputTokens 3000, avgOutputTokens 300
  - Code generation: avgInputTokens 2500, avgOutputTokens 800
  - RAG / Q&A: avgInputTokens 3500, avgOutputTokens 400
  - Agentic / multi-step: avgInputTokens 4500, avgOutputTokens 900
- If qualityRequirement isn't stated: default to "good_enough" for chat/RAG/code/summarisation, "cheapest_that_works" for classification/tagging, "must_stay_frontier" only if user says quality is critical or complex agentic.
- Return ONLY valid JSON. Do not include markdown fences or commentary outside the JSON.
```

## Output Validation Schema (`src/lib/intake-schema.ts`)

Every response is stripped of accidental markdown fences, parsed with `JSON.parse`, and validated with Zod (`IntakeLLMResponseSchema`):
- `lines`: array (`1..12` items)
- `provider`: enum of 6 supported providers
- `requestsPerMonth`: finite number (`1..1,000,000,000`)
- `avgInputTokens`: finite number (`1..1,000,000`)
- `avgOutputTokens`: finite number (`1..200,000`)
- `repeatedPrefixShare` & `deferrableBatchShare`: finite numbers (`0..1`)
- `inferredFields`: array of field keys rendered as `Inferred` badges in the UI

## Why It Is Written This Way
1. **Explicit Legacy Alias Mapping**: Founders frequently type `"GPT-4-class"` or `"Claude"` rather than exact current SKU strings. Putting explicit alias rules in the prompt AND adding `normalizeExtractedLines()` in code guarantees unknown IDs safely fall back to the provider's mid-tier model rather than crashing.
2. **Task-Calibrated Token Heuristics**: Without explicit fallback anchors (e.g., `600 in / 60 out` for ticket tagging vs `2800 in / 350 out` for support chat with a long system prompt), small models guess wildly inconsistent token lengths across runs.
3. **First-Class `inferredFields` Array**: Asking the model to self-report which fields were guessed lets the UI highlight uncertainty transparently before any math executes.

## What We Tried That Didn't Work
- **Free-form JSON without alias rules**: Early tests with `"GPT-4-class models"` and `"nightly job that tags 200k tickets"` caused the parser to emit literal strings like `"gpt-4"` or omit `deferrableBatchShare` (`0`), missing batch savings and failing catalog lookup. Adding explicit alias mappings, `"nightly job"` -> `deferrableBatchShare: 1.0`, and `normalizeExtractedLines()` fixed both issues.
- **Skipping code-level post-normalization**: Relying solely on `responseMimeType: "application/json"` does not enforce numeric bounds or valid `modelId` membership; pairing Gemini's JSON mode with Zod + catalog lookup made invalid payloads impossible to reach the cost engine.
