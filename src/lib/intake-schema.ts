import { z } from 'zod';
import { MODEL_CATALOG, getModelById } from './models';
import { ProviderId, QualityRequirement, TaskType, WorkloadLineInput } from './types';

export const MAX_INTAKE_DESCRIPTION_LENGTH = 2000;
export const MAX_WORKLOAD_LINES = 12;

export const ProviderIdSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'groq',
]);

export const TaskTypeSchema = z.enum([
  'chat',
  'classification_extraction',
  'summarisation',
  'code_generation',
  'rag_qa',
  'agentic_multi_step',
]);

export const QualityRequirementSchema = z.enum([
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
]);

export const InferredFieldSchema = z.enum([
  'provider',
  'modelId',
  'requestsPerMonth',
  'avgInputTokens',
  'avgOutputTokens',
  'taskType',
  'qualityRequirement',
  'repeatedPrefixShare',
  'deferrableBatchShare',
]);

export type InferredField = z.infer<typeof InferredFieldSchema>;

export const ExtractedWorkloadLineSchema = z.object({
  name: z.string().trim().min(1).max(80),
  provider: ProviderIdSchema,
  modelId: z.string().trim().min(1).max(80),
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(1).max(1_000_000),
  avgOutputTokens: z.number().finite().min(1).max(200_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  deferrableBatchShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(InferredFieldSchema).default([]),
});

export const IntakeLLMResponseSchema = z.object({
  lines: z.array(ExtractedWorkloadLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  notes: z.string().max(400).optional(),
});

export type IntakeLLMResponse = z.infer<typeof IntakeLLMResponseSchema>;

/**
 * Normalizes a validated LLM response against the canonical model catalog.
 * If the LLM emits an unknown modelId (e.g. a legacy alias like "gpt-4o"),
 * maps it cleanly to the closest current model in the same provider and marks modelId as inferred.
 */
export function normalizeExtractedLines(
  raw: IntakeLLMResponse
): { lines: WorkloadLineInput[]; notes: string | null } {
  const lines: WorkloadLineInput[] = raw.lines.map((item, idx) => {
    const inferredSet = new Set<string>(item.inferredFields);
    let resolvedProvider: ProviderId = item.provider;
    let resolvedModel = getModelById(item.modelId);

    if (!resolvedModel) {
      // Fallback: pick mid-tier model for that provider, or OpenAI mid-tier
      const providerModels = MODEL_CATALOG.filter((m) => m.provider === resolvedProvider);
      resolvedModel =
        providerModels.find((m) => m.role === 'mid') ??
        providerModels[0] ??
        MODEL_CATALOG[0];
      resolvedProvider = resolvedModel.provider;
      inferredSet.add('modelId');
    } else if (resolvedModel.provider !== resolvedProvider) {
      resolvedProvider = resolvedModel.provider;
      inferredSet.add('provider');
    }

    return {
      id: `line-${idx + 1}-${Math.random().toString(36).slice(2, 7)}`,
      name: item.name,
      provider: resolvedProvider,
      modelId: resolvedModel.id,
      requestsPerMonth: Math.round(item.requestsPerMonth),
      avgInputTokens: Math.round(item.avgInputTokens),
      avgOutputTokens: Math.round(item.avgOutputTokens),
      taskType: item.taskType as TaskType,
      qualityRequirement: item.qualityRequirement as QualityRequirement,
      repeatedPrefixShare: Math.round(item.repeatedPrefixShare * 100) / 100,
      deferrableBatchShare: Math.round(item.deferrableBatchShare * 100) / 100,
      inferredFields: Array.from(inferredSet),
    };
  });

  return { lines, notes: raw.notes ?? null };
}

export function buildIntakeSystemPrompt(): string {
  const catalogSummary = MODEL_CATALOG.map(
    (m) => `${m.provider}:${m.id} (${m.name}, ${m.role})`
  ).join('; ');

  return `You are a structured workload extraction parser for TokenTrim, an LLM cost optimizer.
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

Valid catalog model IDs: ${catalogSummary}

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
- Return ONLY valid JSON. Do not include markdown fences or commentary outside the JSON.`;
}
