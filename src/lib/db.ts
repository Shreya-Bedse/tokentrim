import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { WorkloadLineInput, WorkloadOptimizationReport } from './types';

export interface PublicSavedReport {
  id: string;
  createdAt: string;
  lines: WorkloadLineInput[];
  report: WorkloadOptimizationReport;
}

export interface LeadInput {
  reportId: string;
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  alertOptIn?: boolean;
  requestedCall?: boolean;
}

interface LocalStoreData {
  reports: Record<string, PublicSavedReport>;
  leads: Array<LeadInput & { id: string; createdAt: string }>;
}

const memoryReports = new Map<string, PublicSavedReport>();

function getLocalDbPath(): string {
  if (process.env.VERCEL) {
    return '/tmp/tokentrim-local-db.json';
  }
  return path.join(process.cwd(), '.tokentrim-local-db.json');
}

function readLocalStore(): LocalStoreData {
  try {
    const filePath = getLocalDbPath();
    if (!fs.existsSync(filePath)) {
      return { reports: {}, leads: [] };
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      reports: parsed.reports ?? {},
      leads: parsed.leads ?? [],
    };
  } catch {
    return { reports: {}, leads: [] };
  }
}

function writeLocalStore(data: LocalStoreData): void {
  try {
    const filePath = getLocalDbPath();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only test environments; memoryReports still holds entries
  }
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

export function generateReportId(): string {
  return crypto.randomBytes(6).toString('base64url');
}

/**
 * Strips any accidental PII keys from workload lines or report objects before public storage/display.
 */
export function sanitizePublicReport(record: PublicSavedReport): PublicSavedReport {
  const cleanLines: WorkloadLineInput[] = record.lines.map((line) => ({
    id: line.id,
    name: line.name,
    provider: line.provider,
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    deferrableBatchShare: line.deferrableBatchShare,
    ...(line.inferredFields ? { inferredFields: line.inferredFields } : {}),
  }));

  return {
    id: record.id,
    createdAt: record.createdAt,
    lines: cleanLines,
    report: record.report,
  };
}

export async function savePublicReport(
  lines: WorkloadLineInput[],
  report: WorkloadOptimizationReport
): Promise<{ saved: PublicSavedReport; backend: 'supabase' | 'local' }> {
  const id = generateReportId();
  const createdAt = new Date().toISOString();
  const cleanRecord = sanitizePublicReport({ id, createdAt, lines, report });

  const supabase = getSupabaseConfig();
  if (supabase) {
    const res = await fetch(`${supabase.url}/rest/v1/reports`, {
      method: 'POST',
      headers: {
        apikey: supabase.key,
        Authorization: `Bearer ${supabase.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        id: cleanRecord.id,
        created_at: cleanRecord.createdAt,
        workload_lines: cleanRecord.lines,
        report_data: cleanRecord.report,
        current_monthly_cost: cleanRecord.report.totals.currentMonthlyCost,
        optimized_monthly_cost: cleanRecord.report.totals.optimizedMonthlyCost,
        annual_savings: cleanRecord.report.totals.annualSavings,
        savings_band: cleanRecord.report.savingsBand,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`Supabase report insert failed (${res.status}): ${detail}`);
    }

    memoryReports.set(cleanRecord.id, cleanRecord);
    return { saved: cleanRecord, backend: 'supabase' };
  }

  memoryReports.set(cleanRecord.id, cleanRecord);
  const store = readLocalStore();
  store.reports[cleanRecord.id] = cleanRecord;
  writeLocalStore(store);
  return { saved: cleanRecord, backend: 'local' };
}

export async function getPublicReportById(id: string): Promise<PublicSavedReport | null> {
  if (!id || !/^[A-Za-z0-9_-]{4,32}$/.test(id)) {
    return null;
  }

  const supabase = getSupabaseConfig();
  if (supabase) {
    const res = await fetch(
      `${supabase.url}/rest/v1/reports?id=eq.${encodeURIComponent(
        id
      )}&select=id,created_at,workload_lines,report_data&limit=1`,
      {
        headers: {
          apikey: supabase.key,
          Authorization: `Bearer ${supabase.key}`,
        },
        cache: 'no-store',
      }
    );

    if (res.ok) {
      const rows = (await res.json()) as Array<{
        id: string;
        created_at: string;
        workload_lines: WorkloadLineInput[];
        report_data: WorkloadOptimizationReport;
      }>;
      if (rows[0]) {
        return sanitizePublicReport({
          id: rows[0].id,
          createdAt: rows[0].created_at,
          lines: rows[0].workload_lines,
          report: rows[0].report_data,
        });
      }
    }
  }

  const mem = memoryReports.get(id);
  if (mem) return sanitizePublicReport(mem);

  const store = readLocalStore();
  const local = store.reports[id];
  return local ? sanitizePublicReport(local) : null;
}

export async function saveLead(
  lead: LeadInput
): Promise<{ ok: boolean; backend: 'supabase' | 'local' }> {
  const supabase = getSupabaseConfig();
  if (supabase) {
    const res = await fetch(`${supabase.url}/rest/v1/leads`, {
      method: 'POST',
      headers: {
        apikey: supabase.key,
        Authorization: `Bearer ${supabase.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        report_id: lead.reportId,
        email: lead.email,
        company_name: lead.companyName || null,
        role: lead.role || null,
        monthly_spend_band: lead.monthlySpendBand || null,
        alert_opt_in: Boolean(lead.alertOptIn),
        requested_call: Boolean(lead.requestedCall),
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`Supabase lead insert failed (${res.status}): ${detail}`);
    }
    return { ok: true, backend: 'supabase' };
  }

  const store = readLocalStore();
  store.leads.push({
    ...lead,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  });
  writeLocalStore(store);
  return { ok: true, backend: 'local' };
}
