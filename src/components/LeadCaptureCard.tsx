'use client';

import { FormEvent, useState } from 'react';
import { Bell, CheckCircle2, Mail, PhoneCall } from 'lucide-react';
import { WorkloadLineInput, WorkloadOptimizationReport } from '@/lib/types';

interface LeadCaptureCardProps {
  report: WorkloadOptimizationReport;
  lines: WorkloadLineInput[];
  existingReportId: string | null;
  requestedCall: boolean;
  onRequestedCallChange: (val: boolean) => void;
  alertOptIn: boolean;
  onAlertOptInChange: (val: boolean) => void;
  onSavedReport: (reportId: string, shareUrl: string) => void;
}

export function LeadCaptureCard({
  report,
  lines,
  existingReportId,
  requestedCall,
  onRequestedCallChange,
  alertOptIn,
  onAlertOptInChange,
  onSavedReport,
}: LeadCaptureCardProps) {
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState('');
  const [monthlySpendBand, setMonthlySpendBand] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedState, setSubmittedState] = useState<{
    shareUrl: string;
    emailSent: boolean;
  } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          companyName,
          role,
          monthlySpendBand,
          alertOptIn,
          requestedCall,
          reportId: existingReportId ?? undefined,
          lines,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        reportId?: string;
        shareUrl?: string;
        emailSent?: boolean;
      };

      if (!res.ok || !data.reportId || !data.shareUrl) {
        setError(data.error || 'Could not save your report. Please try again.');
        return;
      }

      setSubmittedState({
        shareUrl: data.shareUrl,
        emailSent: Boolean(data.emailSent),
      });
      onSavedReport(data.reportId, data.shareUrl);
    } catch {
      setError('Network error while saving your report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const isHigh = report.savingsBand === 'high';
  const isMinimal = report.savingsBand === 'minimal';

  return (
    <section
      id="save-report"
      aria-labelledby="lead-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      {submittedState ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 font-bold text-lg">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            <span>Report saved{submittedState.emailSent ? ' & emailed!' : '!'}</span>
          </div>
          <p className="text-sm text-slate-600">
            {submittedState.emailSent
              ? 'We sent a link to your report via email.'
              : 'Your public shareable link is ready below (email delivery is skipped in local demo mode without RESEND_API_KEY).'}
          </p>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
            <span className="text-slate-600">Public Report URL (email &amp; company stripped): </span>
            <a
              href={submittedState.shareUrl}
              className="font-mono font-semibold text-emerald-700 underline underline-offset-2 break-all"
            >
              {submittedState.shareUrl}
            </a>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <h3 id="lead-heading" className="text-xl font-bold text-slate-900">
              {isMinimal
                ? 'Tell me when prices drop for my stack'
                : isHigh
                  ? 'Save this report & unlock Meterline committed pricing'
                  : 'Email me a copy & permanent share link'}
            </h3>
            <p className="text-sm text-slate-600">
              {isMinimal
                ? 'Get notified only when a model in your stack drops in price or a cheaper equivalent clears your quality bar.'
                : 'We only keep your email private to send your report link. Public share URLs strip your email and company name.'}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-email" className="block text-xs font-semibold text-slate-700">
                Work Email <span className="text-rose-600">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <div>
              <label htmlFor="lead-company" className="block text-xs font-semibold text-slate-700">
                Company Name <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="lead-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme AI"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <div>
              <label htmlFor="lead-role" className="block text-xs font-semibold text-slate-700">
                Role <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <select
                id="lead-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="">Select role...</option>
                <option value="Founder / CTO">Founder / CTO</option>
                <option value="VP / Head of Engineering">VP / Head of Engineering</option>
                <option value="Staff / Senior AI Engineer">Staff / Senior AI Engineer</option>
                <option value="Product / FinOps">Product / FinOps</option>
              </select>
            </div>

            <div>
              <label htmlFor="lead-spend" className="block text-xs font-semibold text-slate-700">
                Monthly LLM Spend Band <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <select
                id="lead-spend"
                value={monthlySpendBand}
                onChange={(e) => setMonthlySpendBand(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="">Select spend band...</option>
                <option value="<$500/mo">&lt; $500 / mo</option>
                <option value="$500-$2,500/mo">$500 – $2,500 / mo</option>
                <option value="$2,500-$10,000/mo">$2,500 – $10,000 / mo</option>
                <option value="$10,000-$50,000/mo">$10,000 – $50,000 / mo</option>
                <option value="$50,000+/mo">$50,000+ / mo</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-6 pt-1">
            {!isMinimal && (
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requestedCall}
                onChange={(e) => onRequestedCallChange(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <PhoneCall className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>Offer me a 15-min Meterline routing &amp; discount call</span>
            </label>
          )}

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={alertOptIn}
              onChange={(e) => onAlertOptInChange(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
              <Bell className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>Alert me when model prices drop for my stack</span>
            </label>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? 'Saving report...'
              : isMinimal
                ? 'Save Stack & Enable Price Alerts'
                : 'Email Report & Generate Public Link'}
          </button>
        </form>
      )}
    </section>
  );
}
