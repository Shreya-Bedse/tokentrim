'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  AlertCircle,
  Calculator,
  Copy,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { optimizeWorkload } from '@/lib/cost-engine';
import { MAX_INTAKE_DESCRIPTION_LENGTH } from '@/lib/intake-schema';
import {
  MODEL_CATALOG,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
  getModelById,
  getModelsByProvider,
} from '@/lib/models';
import {
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadLineInput,
  WorkloadOptimizationReport,
} from '@/lib/types';
import { LeadCaptureCard } from './LeadCaptureCard';
import { ResultsView } from './ResultsView';

const STORAGE_KEY = 'tokentrim:workload:v1';

const DEFAULT_LINES: WorkloadLineInput[] = [
  {
    id: 'line-default-1',
    name: 'Customer Support Chat',
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    requestsPerMonth: 40_000,
    avgInputTokens: 2_800,
    avgOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.65,
    deferrableBatchShare: 0,
  },
  {
    id: 'line-default-2',
    name: 'Nightly Ticket Tagging',
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    requestsPerMonth: 200_000,
    avgInputTokens: 700,
    avgOutputTokens: 60,
    taskType: 'classification_extraction',
    qualityRequirement: 'cheapest_that_works',
    repeatedPrefixShare: 0.4,
    deferrableBatchShare: 1.0,
  },
];

const EXAMPLE_DESCRIPTIONS = [
  {
    label: 'Support bot + nightly ticket tagging',
    text: 'We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.',
  },
  {
    label: 'Coding copilot + PR summarizer',
    text: 'Engineering team uses Claude Opus for 15k code generation prompts/month (~3k input, 800 output, must stay frontier) plus an overnight PR summarizer on Claude Sonnet for 30k diffs.',
  },
  {
    label: 'RAG assistant on Gemini',
    text: 'Internal docs Q&A bot on Gemini 4 Carbon handling 80k queries per month with a 6,000-token knowledge context prefix.',
  },
];

interface PersistedState {
  description: string;
  aiEnabled: boolean;
  lines: WorkloadLineInput[];
}

function InferredBadge() {
  return (
    <span
      title="Estimated by AI from your plain-English description — please review"
      className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 border border-amber-200"
    >
      Inferred
    </span>
  );
}

const STORAGE_EVENT = 'tokentrim-storage-sync';

function subscribeToStorage(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getStorageSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerStorageSnapshot(): string | null {
  return null;
}

function writeStorageState(next: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function WorkloadCalculator() {
  const rawStored = useSyncExternalStore(
    subscribeToStorage,
    getStorageSnapshot,
    getServerStorageSnapshot
  );

  const persisted = useMemo<PersistedState>(() => {
    if (!rawStored) {
      return { description: '', aiEnabled: true, lines: DEFAULT_LINES };
    }
    try {
      const parsed = JSON.parse(rawStored) as Partial<PersistedState>;
      return {
        description: typeof parsed.description === 'string' ? parsed.description : '',
        aiEnabled: typeof parsed.aiEnabled === 'boolean' ? parsed.aiEnabled : true,
        lines:
          Array.isArray(parsed.lines) && parsed.lines.length > 0 ? parsed.lines : DEFAULT_LINES,
      };
    } catch {
      return { description: '', aiEnabled: true, lines: DEFAULT_LINES };
    }
  }, [rawStored]);

  const { description, aiEnabled, lines } = persisted;

  function setDescription(next: string) {
    writeStorageState({ description: next, aiEnabled, lines });
  }

  function setAiEnabled(next: boolean) {
    writeStorageState({ description, aiEnabled: next, lines });
  }

  function setLines(updater: WorkloadLineInput[] | ((prev: WorkloadLineInput[]) => WorkloadLineInput[])) {
    const nextLines = typeof updater === 'function' ? updater(lines) : updater;
    writeStorageState({ description, aiEnabled, lines: nextLines });
  }

  const [parsing, setParsing] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    type: 'info' | 'warning' | 'success';
    message: string;
  } | null>(null);
  const [needsReviewBeforeCalc, setNeedsReviewBeforeCalc] = useState(false);
  const [report, setReport] = useState<WorkloadOptimizationReport | null>(null);
  const [shareInfo, setShareInfo] = useState<{ id: string; url: string } | null>(null);
  const [requestedCall, setRequestedCall] = useState(false);
  const [alertOptIn, setAlertOptIn] = useState(false);

  const providers = useMemo(() => Object.keys(PROVIDER_LABELS) as ProviderId[], []);

  function updateLine(index: number, patch: Partial<WorkloadLineInput>, editedFields?: string[]) {
    setLines((prev) =>
      prev.map((line, idx) => {
        if (idx !== index) return line;
        const remainingInferred = (line.inferredFields ?? []).filter(
          (f) => !(editedFields ?? []).includes(f)
        );
        return {
          ...line,
          ...patch,
          inferredFields: remainingInferred,
        };
      })
    );
    setShareInfo(null);
  }

  function handleProviderChange(index: number, provider: ProviderId) {
    const modelsForProvider = getModelsByProvider(provider);
    const defaultModel = modelsForProvider.find((m) => m.role === 'mid') ?? modelsForProvider[0];
    updateLine(
      index,
      {
        provider,
        modelId: defaultModel?.id ?? MODEL_CATALOG[0].id,
      },
      ['provider', 'modelId']
    );
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `Workload #${prev.length + 1}`,
        provider: 'anthropic',
        modelId: 'claude-sonnet-5-5',
        requestsPerMonth: 25_000,
        avgInputTokens: 1_200,
        avgOutputTokens: 300,
        taskType: 'rag_qa',
        qualityRequirement: 'good_enough',
        repeatedPrefixShare: 0.4,
        deferrableBatchShare: 0,
      },
    ]);
    setShareInfo(null);
  }

  function duplicateLine(index: number) {
    setLines((prev) => {
      const source = prev[index];
      if (!source) return prev;
      const copy: WorkloadLineInput = {
        ...source,
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${source.name} (copy)`,
      };
      return [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)];
    });
    setShareInfo(null);
  }

  function removeLine(index: number) {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
    setShareInfo(null);
  }

  function resetToExample() {
    writeStorageState({ description: '', aiEnabled, lines: DEFAULT_LINES });
    setIntakeNotice(null);
    setNeedsReviewBeforeCalc(false);
    setReport(null);
    setShareInfo(null);
  }

  async function handleParsePlainEnglish() {
    if (!aiEnabled) {
      setIntakeNotice({
        type: 'info',
        message: 'AI intake is turned off. Edit your workload lines directly in the manual form below.',
      });
      return;
    }

    if (description.trim().length < 10) {
      setIntakeNotice({
        type: 'warning',
        message: 'Write at least a sentence about your models and monthly volume, or use an example.',
      });
      return;
    }

    setParsing(true);
    setIntakeNotice(null);
    setReport(null);
    setShareInfo(null);

    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description }),
      });

      const data = (await res.json()) as {
        lines?: WorkloadLineInput[];
        notes?: string | null;
        error?: string;
        fallbackToManual?: boolean;
      };

      if (!res.ok || !data.lines || data.lines.length === 0) {
        setIntakeNotice({
          type: 'warning',
          message:
            data.error ||
            'Could not parse your description automatically — please enter or adjust your workload in the manual form below.',
        });
        return;
      }

      setLines(data.lines);
      setNeedsReviewBeforeCalc(true);
      setIntakeNotice({
        type: 'success',
        message: `Extracted ${data.lines.length} workload ${
          data.lines.length === 1 ? 'line' : 'lines'
        }. Review the highlighted "Inferred" values below, tweak anything that looks off, then click Calculate Cost Breakdown.${
          data.notes ? ` (${data.notes})` : ''
        }`,
      });
    } catch {
      setIntakeNotice({
        type: 'warning',
        message:
          'Network error reaching the AI parser. Falling back to the manual workload editor below.',
      });
    } finally {
      setParsing(false);
    }
  }

  function handleCalculate() {
    setNeedsReviewBeforeCalc(false);
    const computed = optimizeWorkload(lines);
    setReport(computed);
    setShareInfo(null);
    setRequestedCall(computed.savingsBand === 'high');
    setAlertOptIn(computed.savingsBand === 'minimal');
    setTimeout(() => {
      document.getElementById('results-anchor')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  async function handleGenerateShareLink(): Promise<string | null> {
    if (shareInfo) return shareInfo.url;
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines }),
      });
      const data = (await res.json()) as { id?: string; shareUrl?: string };
      if (res.ok && data.id && data.shareUrl) {
        setShareInfo({ id: data.id, url: data.shareUrl });
        return data.shareUrl;
      }
      return null;
    } catch {
      return null;
    }
  }

  function handleJumpToLeadForm(intent: 'call' | 'alert' | 'save') {
    if (intent === 'call') setRequestedCall(true);
    if (intent === 'alert') setAlertOptIn(true);
    document.getElementById('save-report')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div id="calculator" className="space-y-10">
      {/* Step 1: Plain-English Intake */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Optional AI Intake (Gemini Flash)
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              Describe your LLM workload in plain English
            </h2>
            <p className="text-sm text-slate-600">
              Skip guessing token counts manually. We&apos;ll extract structured lines for you to
              review before any math runs.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span>AI parser {aiEnabled ? 'enabled' : 'disabled (manual only)'}</span>
          </label>
        </div>

        <div className="mt-4 space-y-3">
          <label htmlFor="plain-english-intake" className="sr-only">
            Plain-English LLM workload description
          </label>
          <textarea
            id="plain-english-intake"
            rows={3}
            maxLength={MAX_INTAKE_DESCRIPTION_LENGTH}
            disabled={!aiEnabled}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='e.g. "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100 disabled:text-slate-500"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Try an example:</span>
              {EXAMPLE_DESCRIPTIONS.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  disabled={!aiEnabled}
                  onClick={() => setDescription(ex.text)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-slate-400">
                {description.length}/{MAX_INTAKE_DESCRIPTION_LENGTH}
              </span>
              <button
                type="button"
                disabled={parsing || !aiEnabled}
                onClick={handleParsePlainEnglish}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                {parsing ? 'Extracting fields...' : 'Parse into Workload Form'}
              </button>
            </div>
          </div>

          {intakeNotice && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                intakeNotice.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : intakeNotice.type === 'warning'
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{intakeNotice.message}</p>
            </div>
          )}
        </div>
      </div>

      {/* Step 2: Structured Multi-Line Workload Form (persisted in localStorage) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {needsReviewBeforeCalc
                ? 'Review & Edit Extracted Workloads'
                : 'Your LLM Workload Lines'}
            </h2>
            <p className="text-sm text-slate-600">
              {needsReviewBeforeCalc
                ? 'Fields marked Inferred were estimated from your prompt. Confirm or edit them before calculating.'
                : 'Add every distinct feature or batch job. Your inputs auto-save locally across page reloads.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={resetToExample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset defaults
            </button>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add workload line
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          {lines.map((line, index) => {
            const providerModels = getModelsByProvider(line.provider);
            const selectedModel = getModelById(line.modelId);
            const inferred = new Set(line.inferredFields ?? []);

            return (
              <div
                key={line.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <label htmlFor={`line-name-${line.id}`} className="sr-only">
                      Workload line {index + 1} name
                    </label>
                    <input
                      id={`line-name-${line.id}`}
                      type="text"
                      value={line.name}
                      onChange={(e) => updateLine(index, { name: e.target.value })}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => duplicateLine(index)}
                      aria-label={`Duplicate ${line.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Duplicate
                    </button>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        aria-label={`Remove ${line.name}`}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Provider */}
                  <div>
                    <label
                      htmlFor={`provider-${line.id}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Current Provider
                      {inferred.has('provider') && <InferredBadge />}
                    </label>
                    <select
                      id={`provider-${line.id}`}
                      value={line.provider}
                      onChange={(e) => handleProviderChange(index, e.target.value as ProviderId)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {providers.map((p) => (
                        <option key={p} value={p}>
                          {PROVIDER_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Model */}
                  <div>
                    <label
                      htmlFor={`model-${line.id}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Current Model
                      {inferred.has('modelId') && <InferredBadge />}
                    </label>
                    <select
                      id={`model-${line.id}`}
                      value={line.modelId}
                      onChange={(e) =>
                        updateLine(index, { modelId: e.target.value }, ['modelId'])
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                        </option>
                      ))}
                    </select>
                    {selectedModel && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        List rate: ${selectedModel.inputPer1M}/1M in · ${selectedModel.outputPer1M}
                        /1M out
                      </p>
                    )}
                  </div>

                  {/* Task Type */}
                  <div>
                    <label
                      htmlFor={`task-${line.id}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Task Type
                      {inferred.has('taskType') && <InferredBadge />}
                    </label>
                    <select
                      id={`task-${line.id}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(index, { taskType: e.target.value as TaskType }, ['taskType'])
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
                        <option key={t} value={t}>
                          {TASK_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quality Requirement */}
                  <div>
                    <label
                      htmlFor={`quality-${line.id}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Quality Requirement
                      {inferred.has('qualityRequirement') && <InferredBadge />}
                    </label>
                    <select
                      id={`quality-${line.id}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(
                          index,
                          { qualityRequirement: e.target.value as QualityRequirement },
                          ['qualityRequirement']
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {(
                        Object.keys(QUALITY_REQUIREMENT_LABELS) as QualityRequirement[]
                      ).map((q) => (
                        <option key={q} value={q}>
                          {QUALITY_REQUIREMENT_LABELS[q]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  {/* Requests per month */}
                  <div>
                    <label
                      htmlFor={`reqs-${line.id}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Requests / Month
                      {inferred.has('requestsPerMonth') && <InferredBadge />}
                    </label>
                    <input
                      id={`reqs-${line.id}`}
                      type="number"
                      min={0}
                      step={1000}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLine(
                          index,
                          { requestsPerMonth: Math.max(0, Number(e.target.value) || 0) },
                          ['requestsPerMonth']
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Avg Input Tokens */}
                  <div>
                    <label
                      htmlFor={`in-tok-${line.id}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Avg Input Tokens / Req
                      {inferred.has('avgInputTokens') && <InferredBadge />}
                    </label>
                    <input
                      id={`in-tok-${line.id}`}
                      type="number"
                      min={0}
                      step={100}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLine(
                          index,
                          { avgInputTokens: Math.max(0, Number(e.target.value) || 0) },
                          ['avgInputTokens']
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Avg Output Tokens */}
                  <div>
                    <label
                      htmlFor={`out-tok-${line.id}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Avg Output Tokens / Req
                      {inferred.has('avgOutputTokens') && <InferredBadge />}
                    </label>
                    <input
                      id={`out-tok-${line.id}`}
                      type="number"
                      min={0}
                      step={50}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLine(
                          index,
                          { avgOutputTokens: Math.max(0, Number(e.target.value) || 0) },
                          ['avgOutputTokens']
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Caching & Batch sliders */}
                <div className="grid gap-4 sm:grid-cols-2 pt-1">
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <label htmlFor={`cache-share-${line.id}`}>
                        Repeated Prompt Prefix Share (Caching)
                        {inferred.has('repeatedPrefixShare') && <InferredBadge />}
                      </label>
                      <span className="font-mono text-slate-900">
                        {Math.round(line.repeatedPrefixShare * 100)}%
                      </span>
                    </div>
                    <input
                      id={`cache-share-${line.id}`}
                      type="range"
                      min={0}
                      max={95}
                      step={5}
                      value={Math.round(line.repeatedPrefixShare * 100)}
                      onChange={(e) =>
                        updateLine(
                          index,
                          { repeatedPrefixShare: Number(e.target.value) / 100 },
                          ['repeatedPrefixShare']
                        )
                      }
                      className="mt-2 w-full accent-slate-900"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      System prompt / few-shot examples (~
                      {Math.round(line.avgInputTokens * line.repeatedPrefixShare).toLocaleString()}{' '}
                      tokens/req)
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <label htmlFor={`batch-share-${line.id}`}>
                        Requests That Can Wait up to 24h (Batch)
                        {inferred.has('deferrableBatchShare') && <InferredBadge />}
                      </label>
                      <span className="font-mono text-slate-900">
                        {Math.round(line.deferrableBatchShare * 100)}%
                      </span>
                    </div>
                    <input
                      id={`batch-share-${line.id}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(line.deferrableBatchShare * 100)}
                      onChange={(e) =>
                        updateLine(
                          index,
                          { deferrableBatchShare: Number(e.target.value) / 100 },
                          ['deferrableBatchShare']
                        )
                      }
                      className="mt-2 w-full accent-slate-900"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Nightly jobs, evals, bulk classification, or async enrichment
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            100% deterministic cost math from published provider rates — no AI guesses in the
            numbers.
          </p>
          <button
            type="button"
            onClick={handleCalculate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            {needsReviewBeforeCalc
              ? 'Confirm Inputs & Calculate Savings'
              : 'Calculate Cost Breakdown'}
          </button>
        </div>
      </div>

      {/* Step 3: Results & Post-Results Lead Capture */}
      <div id="results-anchor" className="space-y-8">
        {report && (
          <>
            <ResultsView
              report={report}
              lines={lines}
              shareUrl={shareInfo?.url ?? null}
              onGenerateShareLink={handleGenerateShareLink}
              onJumpToLeadForm={handleJumpToLeadForm}
            />
            <LeadCaptureCard
              report={report}
              lines={lines}
              existingReportId={shareInfo?.id ?? null}
              requestedCall={requestedCall}
              onRequestedCallChange={setRequestedCall}
              alertOptIn={alertOptIn}
              onAlertOptInChange={setAlertOptIn}
              onSavedReport={(id, url) => setShareInfo({ id, url })}
            />
          </>
        )}
      </div>
    </div>
  );
}
