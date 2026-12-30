-- Bike Match: Traffic Puzzle — Migration 009
-- Real Level Analytics (win / fail / abandon drop-off) & Remote Level Publishing support:
--   1. public.level_attempts (lightweight outcome events written by authenticated players)
--   2. Composite FK & analytics indexes
--   3. Upgraded public.get_level_funnel() returning clears, fails, abandons, drop_off_pct,
--      avg_moves, avg_duration_sec, and first_try_clears (ops roles ONLY)

create table if not exists public.level_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  level_file text not null check (level_file ~ '^level-[0-9]{1,3}\.json$'),
  outcome text not null check (outcome in ('win', 'fail', 'abandon')),
  moves integer not null default 0 check (moves >= 0 and moves <= 5000),
  duration_sec integer not null default 0 check (duration_sec >= 0 and duration_sec <= 86400),
  created_at timestamptz not null default now()
);

create index if not exists idx_level_attempts_file_outcome
  on public.level_attempts (level_file, outcome);

create index if not exists idx_level_attempts_user_id
  on public.level_attempts (user_id);

alter table public.level_attempts enable row level security;

drop policy if exists "Players insert own level attempts" on public.level_attempts;
create policy "Players insert own level attempts" on public.level_attempts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users or ops read level attempts" on public.level_attempts;
create policy "Users or ops read level attempts" on public.level_attempts
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or public.has_ops_role(array['viewer', 'operator', 'owner'])
  );

revoke select, insert, update, delete on table public.level_attempts from anon;
revoke update, delete on table public.level_attempts from authenticated;

-- Upgrade level funnel analytics via get_level_funnel_v2() (non-destructive signature evolution)
create or replace function public.get_level_funnel_v2()
returns table (
  level_file text,
  clears bigint,
  fails bigint,
  abandons bigint,
  drop_off_pct numeric,
  avg_moves numeric,
  avg_duration_sec numeric,
  first_try_clears bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_ops_role(array['viewer', 'operator', 'owner']) then
    raise exception 'Forbidden: ops role required' using errcode = '42501';
  end if;

  return query
  with comp as (
    select
      lc.level_file,
      count(*) as comp_clears,
      round(avg(lc.moves), 1) as comp_avg_moves,
      round(avg(lc.duration_sec), 1) as comp_avg_dur,
      count(*) filter (where lc.first_try) as comp_first_try
    from public.level_completions lc
    group by lc.level_file
  ),
  att as (
    select
      la.level_file,
      count(*) filter (where la.outcome = 'win') as att_wins,
      count(*) filter (where la.outcome = 'fail') as att_fails,
      count(*) filter (where la.outcome = 'abandon') as att_abandons,
      round(avg(la.moves) filter (where la.outcome = 'win'), 1) as att_avg_moves,
      round(avg(la.duration_sec) filter (where la.outcome = 'win'), 1) as att_avg_dur
    from public.level_attempts la
    group by la.level_file
  ),
  all_files as (
    select c.level_file from comp c
    union
    select a.level_file from att a
  )
  select
    af.level_file,
    greatest(coalesce(c.comp_clears, 0), coalesce(a.att_wins, 0)) as clears,
    coalesce(a.att_fails, 0) as fails,
    coalesce(a.att_abandons, 0) as abandons,
    case
      when (greatest(coalesce(c.comp_clears, 0), coalesce(a.att_wins, 0)) + coalesce(a.att_fails, 0) + coalesce(a.att_abandons, 0)) = 0
        then 0::numeric
      else round(
        100.0 * (coalesce(a.att_fails, 0) + coalesce(a.att_abandons, 0))
        / (greatest(coalesce(c.comp_clears, 0), coalesce(a.att_wins, 0)) + coalesce(a.att_fails, 0) + coalesce(a.att_abandons, 0)),
        1
      )
    end as drop_off_pct,
    coalesce(c.comp_avg_moves, a.att_avg_moves, 0::numeric) as avg_moves,
    coalesce(c.comp_avg_dur, a.att_avg_dur, 0::numeric) as avg_duration_sec,
    coalesce(c.comp_first_try, 0) as first_try_clears
  from all_files af
  left join comp c on c.level_file = af.level_file
  left join att a on a.level_file = af.level_file
  order by af.level_file asc;
end;
$$;

revoke all on function public.get_level_funnel_v2() from public;
revoke execute on function public.get_level_funnel_v2() from anon;
grant execute on function public.get_level_funnel_v2() to authenticated;
