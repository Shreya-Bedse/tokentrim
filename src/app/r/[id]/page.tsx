import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { ResultsView } from '@/components/ResultsView';
import { getPublicReportById } from '@/lib/db';

function formatUsd(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const saved = await getPublicReportById(id);

  if (!saved) {
    return {
      title: 'Report Not Found — TokenTrim by Meterline',
    };
  }

  const { totals, savingsBand } = saved.report;
  const title =
    savingsBand === 'minimal'
      ? `TokenTrim Audit: ${formatUsd(totals.currentMonthlyCost)}/mo stack is already lean`
      : `Save ${formatUsd(totals.annualSavings)}/yr (${totals.savingsPercent}% off) — TokenTrim Audit`;
  const description = `Current LLM spend: ${formatUsd(
    totals.currentMonthlyCost
  )}/mo → Optimised: ${formatUsd(totals.optimizedMonthlyCost)}/mo across ${
    saved.lines.length
  } workloads. Public report excludes email and company info.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

async function ReportContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const saved = await getPublicReportById(id);

  if (!saved) {
    notFound();
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Run your own LLM cost audit
        </Link>
        <span className="text-xs text-slate-500">
          Generated {new Date(saved.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' })} ·
          Email &amp; company stripped
        </span>
      </div>

      <ResultsView
        report={saved.report}
        lines={saved.lines}
        shareUrl={`/r/${saved.id}`}
        isPublicView
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Want to check what your own LLM stack should cost?
        </h2>
        <p className="text-sm text-slate-600">
          Describe your workload in plain English or enter token volumes directly — free, instant,
          and no login required.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
        >
          Audit my LLM stack
        </Link>
      </div>
    </>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 space-y-6">
        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              Loading cost report...
            </div>
          }
        >
          <ReportContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
