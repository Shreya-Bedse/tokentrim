import { NextRequest, NextResponse } from 'next/server';
import { optimizeWorkload } from '@/lib/cost-engine';
import { getPublicReportById, saveLead, savePublicReport } from '@/lib/db';
import { sendReportEmail } from '@/lib/email';
import { checkRateLimit, extractClientIp } from '@/lib/rate-limit';
import { LeadCaptureRequestSchema } from '@/lib/validation';

const LEAD_RATE_LIMIT_PER_HOUR = 10;

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);
  const rateCheck = checkRateLimit(
    `leads:${clientIp}`,
    LEAD_RATE_LIMIT_PER_HOUR,
    60 * 60 * 1000
  );

  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: 'Too many submissions from this IP. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const parsed = LeadCaptureRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid lead submission.' },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    let reportRecord = data.reportId ? await getPublicReportById(data.reportId) : null;

    if (!reportRecord) {
      if (!data.lines || data.lines.length === 0) {
        return NextResponse.json(
          { error: 'Workload lines or a valid reportId are required to save a report.' },
          { status: 400 }
        );
      }
      const computed = optimizeWorkload(data.lines);
      const { saved } = await savePublicReport(data.lines, computed);
      reportRecord = saved;
    }

    await saveLead({
      reportId: reportRecord.id,
      email: data.email,
      companyName: data.companyName,
      role: data.role,
      monthlySpendBand: data.monthlySpendBand,
      alertOptIn: data.alertOptIn,
      requestedCall: data.requestedCall,
    });

    const origin = request.nextUrl.origin;
    const shareUrl = `${origin}/r/${reportRecord.id}`;

    const emailResult = await sendReportEmail({
      toEmail: data.email,
      shareUrl,
      currentMonthlyCost: reportRecord.report.totals.currentMonthlyCost,
      optimizedMonthlyCost: reportRecord.report.totals.optimizedMonthlyCost,
      annualSavings: reportRecord.report.totals.annualSavings,
      savingsBand: reportRecord.report.savingsBand,
      alertOptIn: data.alertOptIn,
    });
   console.log('TOKENTRIM EMAIL RESULT:', {
  sent: emailResult.sent,
  provider: emailResult.provider,
  reason: emailResult.reason,
});

    return NextResponse.json({
      ok: true,
      reportId: reportRecord.id,
      shareUrl,
      emailSent: emailResult.sent,
      emailStatus: emailResult.provider,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to capture lead.' },
      { status: 500 }
    );
  }
}
