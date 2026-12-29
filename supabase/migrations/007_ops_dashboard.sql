-- Bike Match: Traffic Puzzle — Migration 007
-- 24/7 Ops & Game Progress Dashboard:
--   1. public.service_health_logs (public read-only history written by health-check Edge Function)
--   2. public.get_ops_summary() (non-PII aggregate KPIs for the 24/7 dashboard)
--   3. public.get_level_funnel() (aggregate clears per level file, zero PII)

create table if not exists public.service_health_logs (
  id uuid primary key default gen_random_uuid(),
  service_name text not null,
  target_url text not null,
  status_code integer null,
  latency_ms integer not null default 0,
  ok boolean not null default false,
  error_message text null,
  checked_at timestamptz not null default now()
);

create index if not exists idx_service_health_checked_at
  on public.service_health_logs (checked_at desc);

create index if not exists idx_service_health_name_checked
  on public.service_health_logs (service_name, checked_at desc);

alter table public.service_health_logs enable row level security;

drop policy if exists "Public read service health logs" on public.service_health_logs;
create policy "Public read service health logs" on public.service_health_logs
  for select
  using (true);

create or replace function public.get_ops_summary()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'total_players', (select count(*) from public.player_profiles),
    'active_24h', (select count(*) from public.player_profiles where updated_at >= now() - interval '24 hours'),
    'total_wins', (select coalesce(sum(total_wins), 0) from public.player_profiles),
    'total_clans', (select count(*) from public.clans),
    'total_daily_scores', (select count(*) from public.daily_challenge_scores),
    'daily_today_count', (select count(*) from public.daily_challenge_scores where challenge_date = current_date),
    'uptime_24h_pct', (
      select coalesce(round(100.0 * avg(case when ok then 1 else 0 end), 2), 100.0)
      from public.service_health_logs
      where checked_at >= now() - interval '24 hours'
    ),
    'avg_latency_ms', (
      select coalesce(round(avg(latency_ms)), 0)
      from public.service_health_logs
      where checked_at >= now() - interval '24 hours' and ok = true
    ),
    'last_check_at', (
      select max(checked_at) from public.service_health_logs
    )
  );
$$;

revoke all on function public.get_ops_summary() from public;
grant execute on function public.get_ops_summary() to anon, authenticated;

create or replace function public.get_level_funnel()
returns table (
  level_file text,
  clears bigint,
  avg_moves numeric,
  first_try_clears bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    lc.level_file,
    count(*) as clears,
    round(avg(lc.moves), 1) as avg_moves,
    count(*) filter (where lc.first_try) as first_try_clears
  from public.level_completions lc
  group by lc.level_file
  order by lc.level_file asc;
$$;

revoke all on function public.get_level_funnel() from public;
grant execute on function public.get_level_funnel() to anon, authenticated;
