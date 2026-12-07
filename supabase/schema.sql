-- Run this once in Supabase -> SQL Editor

create table if not exists funds (
  scheme_code   text primary key,
  scheme_name   text not null,
  category      text,
  fund_house    text,
  benchmark_id  text,               -- key from lib/benchmarks.ts
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- Daily NAV log (filled by the daily cron)
create table if not exists daily_navs (
  scheme_code text not null references funds(scheme_code) on delete cascade,
  nav_date    date not null,
  nav         numeric not null,
  fetched_at  timestamptz not null default now(),
  primary key (scheme_code, nav_date)
);

-- One row per weekly report
create table if not exists reports (
  id              bigint generated always as identity primary key,
  week_ending     date not null,
  verdict         text not null,       -- 'No action needed' | 'One fund worth watching' | 'Consider reviewing your allocation'
  verdict_reason  text,
  market_summary  text,
  market_context  jsonb,               -- index moves + headlines
  ai_model        text,
  created_at      timestamptz not null default now()
);

-- One row per fund per weekly report (multi-week trend tracking)
create table if not exists weekly_snapshots (
  id            bigint generated always as identity primary key,
  report_id     bigint not null references reports(id) on delete cascade,
  week_ending   date not null,
  scheme_code   text not null,
  scheme_name   text,
  category      text,
  nav           numeric,
  nav_date      date,
  ret_1w        numeric,  ret_1m numeric,  ret_ytd numeric,
  bench_label   text,
  bench_1w      numeric,  bench_1m numeric, bench_ytd numeric,
  cat_1w        numeric,  cat_1m  numeric,  cat_ytd  numeric,
  cat_peers     int,
  summary       text,
  created_at    timestamptz not null default now()
);
create index if not exists idx_snap_code_week on weekly_snapshots (scheme_code, week_ending);

-- Meera's five funds (Direct-Growth). Edit freely from the web form afterwards.
insert into funds (scheme_code, scheme_name, category, benchmark_id) values
  ('120716', 'UTI Nifty 50 Index Fund - Direct Plan - Growth', 'Other Scheme - Index Funds', 'NIFTY50'),
  ('118989', 'HDFC Mid Cap Fund - Direct Plan - Growth Option', 'Equity Scheme - Mid Cap Fund', 'NIFTYMID150'),
  ('125497', 'SBI Small Cap Fund - Direct Plan - Growth', 'Equity Scheme - Small Cap Fund', 'NIFTYSMALL250'),
  ('120062', 'HSBC Short Duration Fund - Growth Direct', 'Debt Scheme - Short Duration Fund', 'SHORT_DEBT'),
  ('149219', 'ICICI Prudential NASDAQ 100 Index Fund - Direct Plan - Growth', 'Other Scheme - Index Funds', 'NASDAQ100')
on conflict (scheme_code) do nothing;

-- Server uses the service-role key, so RLS can stay on with no public policies.
alter table funds enable row level security;
alter table daily_navs enable row level security;
alter table reports enable row level security;
alter table weekly_snapshots enable row level security;
