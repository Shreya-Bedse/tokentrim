import { ImageResponse } from 'next/og';
import { getPublicReportById } from '@/lib/db';

export const alt = 'TokenTrim by Meterline — LLM Cost Optimization Report';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function formatUsd(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n);
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const saved = await getPublicReportById(id);

  if (!saved) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '64px',
            backgroundColor: '#0f172a',
            color: '#ffffff',
            fontFamily: 'sans-serif',
          }}
        >
          <div style={{ display: 'flex', fontSize: 28, color: '#34d399', fontWeight: 700 }}>
            TokenTrim by Meterline
          </div>
          <div style={{ display: 'flex', fontSize: 56, fontWeight: 800, marginTop: 16 }}>
            Free LLM Cost Optimizer
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: '#cbd5e1', marginTop: 16 }}>
            Stop paying frontier prices for routine LLM calls.
          </div>
        </div>
      ),
      size
    );
  }

  const { totals, savingsBand, lines } = saved.report;
  const headline =
    savingsBand === 'minimal'
      ? 'Stack Already Efficient'
      : `Save ${formatUsd(totals.annualSavings)} / year`;

  const workloadCountLabel = `${lines.length} ${
    lines.length === 1 ? 'Workload' : 'Workloads'
  } Audited`;
  const subBadgeLabel =
    savingsBand === 'minimal'
      ? 'Honest LLM Cost Audit'
      : `${totals.savingsPercent}% Cost Reduction Identified`;
  const currentMonthlyStr = `${formatUsd(totals.currentMonthlyCost)}/mo`;
  const optimizedMonthlyStr = `${formatUsd(totals.optimizedMonthlyCost)}/mo`;
  const meterlineMonthlyStr = `${formatUsd(totals.withMeterlineMonthlyCost)}/mo`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          backgroundColor: '#0f172a',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: '#10b981',
                color: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: 24,
              }}
            >
              T
            </div>
            <div style={{ display: 'flex', fontSize: 28, fontWeight: 700 }}>
              TokenTrim by Meterline
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              borderRadius: 999,
              padding: '8px 18px',
              fontSize: 20,
              color: '#94a3b8',
            }}
          >
            {workloadCountLabel}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              fontSize: 24,
              color: '#34d399',
              fontWeight: 700,
              textTransform: 'uppercase',
            }}
          >
            {subBadgeLabel}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 74,
              fontWeight: 900,
              lineHeight: 1.05,
              color: '#fde68a',
            }}
          >
            {headline}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 24 }}>
          <div
            style={{
              flex: 1,
              backgroundColor: '#1e293b',
              borderRadius: 16,
              padding: '22px 26px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ display: 'flex', fontSize: 20, color: '#94a3b8' }}>
              Current Monthly Spend
            </div>
            <div style={{ display: 'flex', fontSize: 42, fontWeight: 800, marginTop: 6 }}>
              {currentMonthlyStr}
            </div>
          </div>

          <div
            style={{
              flex: 1,
              backgroundColor: '#064e3b',
              border: '2px solid #10b981',
              borderRadius: 16,
              padding: '22px 26px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ display: 'flex', fontSize: 20, color: '#a7f3d0' }}>
              Optimised Monthly Spend
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: 42,
                fontWeight: 800,
                color: '#34d399',
                marginTop: 6,
              }}
            >
              {optimizedMonthlyStr}
            </div>
          </div>

          <div
            style={{
              flex: 1,
              backgroundColor: '#1e293b',
              borderRadius: 16,
              padding: '22px 26px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ display: 'flex', fontSize: 20, color: '#fcd34d' }}>
              With Meterline (-20%)
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: 42,
                fontWeight: 800,
                color: '#fde68a',
                marginTop: 6,
              }}
            >
              {meterlineMonthlyStr}
            </div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
