import { NextRequest, NextResponse } from 'next/server';
import { getPublicReportById } from '@/lib/db';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const report = await getPublicReportById(id);

  if (!report) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }

  // Only non-PII public fields are ever stored or returned
  return NextResponse.json(report);
}
