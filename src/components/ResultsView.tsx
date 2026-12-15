'use client';

import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  Copy,
  Layers,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { TASK_TYPE_LABELS } from '@/lib/models';
import {
  TaskQualityTier,
  WorkloadLineInput,
  WorkloadOptimizationReport,
} from '@/lib/types';

interface ResultsViewProps {
  report: WorkloadOptimizationReport;
  lines: WorkloadLineInput[];
  /** Present on public /r/[id] pages or after saving */
  shareUrl?: string | null;
  /** Callback on interactive page to generate a shareable /r/[id] link without requiring email */
  onGenerateShareLink?: () => Promise<string | null>;
  /** Callback when user clicks high-savings Meterline CTA or minimal-savings alert CTA */
  onJumpToLeadForm?: (intent: 'call' | 'alert' | 'save') => void;
  isPublicView?: boolean;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount > 0 && amount < 10 ? 2 : 0,
    maximumFractionDigits: amount > 0 && amount < 10 ? 2 : 0,
  }).format(amount);
}

const TIER_BADGE_STYLES: Record<TaskQualityTier, { label: string; className: string }> = {
  frontier: {
    label: 'Frontier',
    className: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  strong: {
    label: 'Strong',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  efficient: {
    label: 'Efficient',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  not_recommended: {
    label: 'Not Rec.',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function ResultsView({
  report,
  lines,
  shareUrl,
  onGenerateShareLink,
  onJumpToLeadForm,
  isPublicView = false,
}: ResultsViewProps) {
  const [copied, setCopied] = useState(false);
  const [creatingShare, setCreatingShare] = useState(false);
  const [localShareUrl, setLocalShareUrl] = useState<string | null>(shareUrl ?? null);

  const activeShareUrl = shareUrl ?? localShareUrl;

  const leverRows = [
    {
      key: 'downgrade',
      label: 'Model Downgrade',
      description: 'Match model tier to task difficulty without overpaying for frontier weights',
      value: report.totals.levers.downgrade,
      barColor: 'bg-emerald-600',
    },
    {
      key: 'routing',
      label: 'Complexity Routing',
      description: 'Route routine requests to small models, keep complex calls on primary',
      value: report.totals.levers.routing,
      barColor: 'bg-teal-500',
    },
    {
      key: 'caching',
      label: 'Prompt Caching',
      description: 'Discount repeated system prompts & shared prefixes at real cache rates',
      value: report.totals.levers.caching,
      barColor: 'bg-sky-600',
    },
    {
      key: 'batch',
      label: 'Batch / Off-Peak',
      description: '50% async Batch API or off-peak discount on 24h-deferrable workloads',
      value: report.totals.levers.batch,
      barColor: 'bg-indigo-600',
    },
  ];

  const maxLever = Math.max(1, ...leverRows.map((l) => l.value));

  async function handleShareClick() {
    let url = activeShareUrl;
    if (!url && onGenerateShareLink) {
      setCreatingShare(true);
      try {
        url = await onGenerateShareLink();
        if (url) setLocalShareUrl(url);
      } finally {
        setCreatingShare(false);
      }
    }
    if (url && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <section aria-labelledby="results-heading" className="space-y-8">
      {/* Headline Summary Card */}
      <div className="rounded-2xl bg-slate-900 p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              {isPublicView ? 'Shared TokenTrim Audit' : 'Optimization Breakdown'}
            </p>
            <h2 id="results-heading" className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {report.savingsBand === 'minimal'
                ? 'Your LLM stack is already lean'
                : `Cut your LLM bill by ${report.totals.savingsPercent}%`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {(activeShareUrl || onGenerateShareLink) && (
              <button
                type="button"
                onClick={handleShareClick}
                disabled={creatingShare}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700 transition-colors disabled:opacity-60"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Copied link
                  </>
                ) : activeShareUrl ? (
                  <>
                    <Copy className="h-4 w-4 text-slate-300" aria-hidden="true" />
                    Copy share URL
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    {creatingShare ? 'Creating link...' : 'Get shareable URL'}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {activeShareUrl && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-slate-800/70 px-3.5 py-2 text-xs text-slate-300">
            <span>
              Public link (email &amp; company stripped):{' '}
              <a
                href={activeShareUrl}
                className="font-mono text-emerald-300 underline underline-offset-2"
              >
                {activeShareUrl}
              </a>
            </span>
          </div>
        )}

        {/* 3 Big Headline Numbers */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-4">
            <p className="text-xs font-medium text-slate-400">Current Monthly Spend</p>
            <p className="mt-1 font-mono text-3xl font-bold text-white sm:text-4xl">
              {formatUsd(report.totals.currentMonthlyCost)}
              <span className="text-base font-normal text-slate-400">/mo</span>
            </p>
          </div>

          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/40 p-4">
            <p className="text-xs font-medium text-emerald-300">Optimised Monthly Spend</p>
            <p className="mt-1 font-mono text-3xl font-bold text-emerald-400 sm:text-4xl">
              {formatUsd(report.totals.optimizedMonthlyCost)}
              <span className="text-base font-normal text-emerald-300/80">/mo</span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-4">
            <p className="text-xs font-medium text-slate-400">Annual Savings (DIY Levers)</p>
            <p className="mt-1 font-mono text-3xl font-bold text-amber-300 sm:text-4xl">
              {formatUsd(report.totals.annualSavings)}
              <span className="text-base font-normal text-slate-400">/yr</span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {formatUsd(report.totals.monthlySavings)}/mo saved across {report.lines.length}{' '}
              {report.lines.length === 1 ? 'workload' : 'workloads'}
            </p>
          </div>
        </div>

        {/* Meterline Committed Capacity Strip (20% on top) */}
        <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-950/20 px-4 py-3 sm:flex-row sm:items-center">
          <div className="text-sm">
            <span className="font-semibold text-amber-300">
              + Meterline Committed Capacity (flat 20% off list on top):
            </span>{' '}
            <span className="text-slate-200">
              drops spend further to{' '}
              <strong className="font-mono text-white">
                {formatUsd(report.totals.withMeterlineMonthlyCost)}/mo
              </strong>{' '}
              ({formatUsd(report.totals.meterlineTotalAnnualSavings)}/yr total savings).
            </span>
          </div>
          {onJumpToLeadForm && report.savingsBand === 'high' && (
            <button
              type="button"
              onClick={() => onJumpToLeadForm('call')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors"
            >
              Capture with Meterline
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Conditional High-Savings vs Minimal-Savings Callout */}
      {report.savingsBand === 'high' && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                High-Impact Workload (&gt; $1,000/mo in savings)
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Save {formatUsd(report.totals.meterlineTotalMonthlySavings)}/mo (
                {formatUsd(report.totals.meterlineTotalAnnualSavings)}/yr) with Meterline&apos;s
                gateway + committed capacity
              </h3>
              <p className="text-sm text-slate-700">
                At your volume, Meterline handles automatic complexity routing and adds a flat 20%
                committed-use discount on top of your optimized stack (an extra{' '}
                <strong>{formatUsd(report.totals.meterlineAdditionalMonthlySavings)}/mo</strong>)
                with zero code rewrite.
              </p>
            </div>
            {onJumpToLeadForm && (
              <button
                type="button"
                onClick={() => onJumpToLeadForm('call')}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Book a Meterline Cost Review
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {report.savingsBand === 'minimal' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Already Efficient (&lt; $50/mo additional savings)
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                No inflated recommendations — your current setup is close to optimal
              </h3>
              <p className="text-sm text-slate-700">
                Switching models or re-architecting caching right now saves under $50/month. Model
                prices drop roughly every quarter — leave your email if you want a ping when a
                cheaper model matches your stack&apos;s quality tier.
              </p>
            </div>
            {onJumpToLeadForm && (
              <button
                type="button"
                onClick={() => onJumpToLeadForm('alert')}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                Notify me when prices drop
              </button>
            )}
          </div>
        </div>
      )}

      {/* Savings Contribution Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              Monthly Savings by Optimization Lever
            </h3>
            <p className="text-sm text-slate-600">
              Levers are evaluated sequentially so savings are never double-counted.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-emerald-700">
            Total DIY Savings: {formatUsd(report.totals.monthlySavings)}/mo
          </span>
        </div>

        <div className="mt-6 space-y-4">
          {leverRows.map((lever) => {
            const widthPct =
              lever.value > 0 ? Math.max(4, Math.round((lever.value / maxLever) * 100)) : 0;
            return (
              <div key={lever.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <div>
                    <span className="font-semibold text-slate-900">{lever.label}</span>
                    <span className="ml-2 hidden text-xs text-slate-500 sm:inline">
                      {lever.description}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-slate-900">
                    {formatUsd(lever.value)}/mo
                  </span>
                </div>
                <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${lever.barColor}`}
                    style={{ width: `${widthPct}%` }}
                    role="progressbar"
                    aria-label={lever.label}
                    aria-valuenow={Math.round(lever.value)}
                    aria-valuemin={0}
                    aria-valuemax={Math.round(maxLever)}
                  />
                </div>
              </div>
            );
          })}

          {/* Meterline 20% bar shown distinctly */}
          <div className="border-t border-slate-100 pt-4 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <div>
                <span className="font-semibold text-amber-800">
                  Meterline Committed Capacity (+20% on top)
                </span>
                <span className="ml-2 hidden text-xs text-slate-500 sm:inline">
                  Applied to remaining post-optimization spend ({formatUsd(report.totals.optimizedMonthlyCost)}/mo)
                </span>
              </div>
              <span className="font-mono font-bold text-amber-800">
                +{formatUsd(report.totals.meterlineAdditionalMonthlySavings)}/mo
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-amber-100/70">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-500"
                style={{
                  width: `${
                    report.totals.meterlineAdditionalMonthlySavings > 0
                      ? Math.max(
                          4,
                          Math.round(
                            (report.totals.meterlineAdditionalMonthlySavings / maxLever) * 100
                          )
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>

        <details className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-800">
            How lever ordering avoids double-counting
          </summary>
          <ol className="mt-2 list-decimal space-y-1 pl-4">
            {report.leverOrderExplanation.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
      </div>

      {/* Per-Line Breakdown & Top 3 Options */}
      <div className="space-y-6">
        <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Layers className="h-5 w-5 text-slate-700" aria-hidden="true" />
          Per-Workload Breakdown &amp; Top 3 Model Options
        </h3>

        {report.lines.map((lineResult, idx) => {
          const inputLine = lines[idx];
          return (
            <article
              key={lineResult.lineId}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-lg font-bold text-slate-900">{lineResult.lineName}</h4>
                    {inputLine && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {TASK_TYPE_LABELS[inputLine.taskType]} ·{' '}
                        {inputLine.requestsPerMonth.toLocaleString()} req/mo
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700">{lineResult.oneSentenceReason}</p>
                </div>

                <div className="flex shrink-0 items-center gap-4 rounded-xl bg-slate-50 px-4 py-2.5 border border-slate-200">
                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-500">Current</p>
                    <p className="font-mono text-sm font-semibold text-slate-700">
                      {formatUsd(lineResult.currentMonthlyCost)}/mo
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] font-medium uppercase text-emerald-700">Optimised</p>
                    <p className="font-mono text-base font-bold text-emerald-700">
                      {formatUsd(lineResult.optimizedMonthlyCost)}/mo
                    </p>
                  </div>
                  <div className="border-l border-slate-200 pl-3">
                    <p className="text-[11px] font-medium uppercase text-slate-500">Saved</p>
                    <p className="font-mono text-base font-bold text-slate-900">
                      {formatUsd(lineResult.monthlySavings)}/mo
                    </p>
                  </div>
                </div>
              </div>

              {/* Change summary pills */}
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700">
                  Current: <strong>{lineResult.currentModel.name}</strong>
                </span>
                <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-900">
                  Primary target: <strong>{lineResult.recommendedModel.name}</strong>
                </span>
                {lineResult.routingSmallModel && lineResult.routingEasyShare > 0 && (
                  <span className="rounded-md bg-teal-50 border border-teal-200 px-2.5 py-1 text-teal-900">
                    Router ({Math.round(lineResult.routingEasyShare * 100)}% routine):{' '}
                    <strong>{lineResult.routingSmallModel.name}</strong>
                  </span>
                )}
                {lineResult.levers.caching > 0 && (
                  <span className="rounded-md bg-sky-50 border border-sky-200 px-2.5 py-1 text-sky-900">
                    Caching: -{formatUsd(lineResult.levers.caching)}/mo
                  </span>
                )}
                {lineResult.levers.batch > 0 && (
                  <span className="rounded-md bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-indigo-900">
                    Batch/Off-peak: -{formatUsd(lineResult.levers.batch)}/mo
                  </span>
                )}
              </div>

              {lineResult.notes.length > 0 && (
                <ul className="space-y-1 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  {lineResult.notes.map((note) => (
                    <li key={note}>• {note}</li>
                  ))}
                </ul>
              )}

              {/* Top 3 Model Options Comparison */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Top 3 Model Options</th>
                      <th className="py-2 px-3 font-semibold">Quality Tier</th>
                      <th className="py-2 px-3 font-semibold text-right">List / mo</th>
                      <th className="py-2 px-3 font-semibold text-right">After Cache &amp; Batch</th>
                      <th className="py-2 pl-3 font-semibold">Trade-off</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lineResult.topThreeOptions.map((opt) => {
                      const tierStyle = TIER_BADGE_STYLES[opt.qualityTier];
                      return (
                        <tr
                          key={opt.model.id}
                          className={opt.isRecommended ? 'bg-emerald-50/40' : ''}
                        >
                          <td className="py-3 pr-3 align-top">
                            <div className="font-semibold text-slate-900">{opt.model.name}</div>
                            <div className="mt-0.5 flex flex-wrap gap-1.5 text-[11px]">
                              <span className="text-slate-500">{opt.model.providerLabel}</span>
                              {opt.isRecommended && (
                                <span className="rounded bg-emerald-600 px-1.5 py-0.2 font-semibold text-white">
                                  Recommended
                                </span>
                              )}
                              {opt.isCurrent && (
                                <span className="rounded bg-slate-200 px-1.5 py-0.2 font-semibold text-slate-700">
                                  Current
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${tierStyle.className}`}
                            >
                              {tierStyle.label}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right align-top font-mono text-slate-700">
                            {formatUsd(opt.monthlyListCost)}
                          </td>
                          <td className="py-3 px-3 text-right align-top font-mono font-semibold text-slate-900">
                            {formatUsd(opt.monthlyLeveragedCost)}
                          </td>
                          <td className="py-3 pl-3 align-top text-xs text-slate-600 max-w-xs">
                            {opt.tradeoffSummary}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
