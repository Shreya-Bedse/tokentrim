import { NextRequest, NextResponse } from 'next/server';
import { optimizeWorkload } from '@/lib/cost-engine';
import { savePublicReport } from '@/lib/db';
import { checkRateLimit, extractClientIp } from '@/lib/rate-limit';
import { SaveReportRequestSchema } from '@/lib/validation';

const REPORT_RATE_LIMIT_PER_HOUR = 30;

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);
  const rateCheck = checkRateLimit(
    `reports:${clientIp}`,
    REPORT_RATE_LIMIT_PER_HOUR,
    60 * 60 * 1000
  );

  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: 'Too many reports saved from this IP. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const parsed = SaveReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid workload payload.' },
      { status: 400 }
    );
  }

  try {
    const report = optimizeWorkload(parsed.data.lines);
    const { saved } = await savePublicReport(parsed.data.lines, report);
    const origin = request.nextUrl.origin;

    return NextResponse.json({
      id: saved.id,
      shareUrl: `${origin}/r/${saved.id}`,
      report: saved.report,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to save public report.',
      },
      { status: 500 }
    );
  }
}
