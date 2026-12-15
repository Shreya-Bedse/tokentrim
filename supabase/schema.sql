-- TokenTrim by Meterline — Supabase PostgreSQL Schema
-- Run this in the Supabase SQL Editor before deploying to production.

create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  workload_lines jsonb not null,
  report_data jsonb not null,
  current_monthly_cost numeric(12, 2) not null,
  optimized_monthly_cost numeric(12, 2) not null,
  annual_savings numeric(12, 2) not null,
  savings_band text not null check (savings_band in ('high', 'moderate', 'minimal'))
);

create index if not exists reports_created_at_idx on public.reports (created_at desc);

-- PII (email, company_name) is isolated in leads and never queried by public /r/[id] routes.
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  report_id text not null references public.reports(id) on delete cascade,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text,
  alert_opt_in boolean not null default false,
  requested_call boolean not null default false
);

create index if not exists leads_report_id_idx on public.leads (report_id);
create index if not exists leads_email_idx on public.leads (email);

-- Enable Row Level Security; all writes/reads happen via Next.js server routes using SERVICE_ROLE_KEY.
alter table public.reports enable row level security;
alter table public.leads enable row level security;
