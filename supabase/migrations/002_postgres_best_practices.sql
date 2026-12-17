-- Bike Match: Traffic Puzzle — Migration 002 (Supabase Postgres Best Practices)
-- Applies:
--   1. Foreign key & leaderboard composite indexes (schema-foreign-key-indexes, query-composite-indexes)
--   2. Cached (select auth.uid()) RLS policies scoped to authenticated (security-rls-performance)
--   3. Missing RLS policies on level_completions, iap_receipts, remote_levels
--   4. Safe SECURITY DEFINER RPC for global leaderboard + updated_at trigger

-- ============================================================================
-- 1. INDEXES ON FOREIGN KEYS & HOT QUERY PATHS
-- ============================================================================
create index if not exists player_profiles_leaderboard_idx
  on public.player_profiles (score desc, first_try_wins desc);

create index if not exists transactions_user_created_idx
  on public.transactions (user_id, created_at desc);

create index if not exists level_completions_user_created_idx
  on public.level_completions (user_id, created_at desc);

create index if not exists clans_owner_id_idx
  on public.clans (owner_id);

create index if not exists clan_heart_requests_clan_created_idx
  on public.clan_heart_requests (clan_id, created_at desc);

create index if not exists clan_heart_requests_requester_id_idx
  on public.clan_heart_requests (requester_id);

create index if not exists iap_receipts_user_id_idx
  on public.iap_receipts (user_id);

create index if not exists remote_levels_active_sort_idx
  on public.remote_levels (sort_order)
  where is_active = true;

-- ============================================================================
-- 2. OPTIMIZED RLS POLICIES USING (select auth.uid())
-- ============================================================================
drop policy if exists "Users read own profile" on public.player_profiles;
drop policy if exists "Users update own profile" on public.player_profiles;
drop policy if exists "Users insert own profile" on public.player_profiles;

create policy "Users read own profile" on public.player_profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users update own profile" on public.player_profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users insert own profile" on public.player_profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users manage own save" on public.player_saves;
create policy "Users manage own save" on public.player_saves
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users read own transactions" on public.transactions;
create policy "Users read own transactions" on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read own completions" on public.level_completions;
create policy "Users read own completions" on public.level_completions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read own iap receipts" on public.iap_receipts;
create policy "Users read own iap receipts" on public.iap_receipts
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Authenticated create clan" on public.clans;
create policy "Authenticated create clan" on public.clans
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users join/leave own clan membership" on public.clan_members;
create policy "Users join/leave own clan membership" on public.clan_members
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users create own heart requests" on public.clan_heart_requests;
create policy "Users create own heart requests" on public.clan_heart_requests
  for insert to authenticated
  with check ((select auth.uid()) = requester_id);

alter table public.remote_levels enable row level security;
drop policy if exists "Public read active remote levels" on public.remote_levels;
create policy "Public read active remote levels" on public.remote_levels
  for select
  using (is_active = true);

-- ============================================================================
-- 3. AUTO-UPDATE updated_at TRIGGER
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_player_profiles_updated_at on public.player_profiles;
create trigger trg_player_profiles_updated_at
  before update on public.player_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_player_saves_updated_at on public.player_saves;
create trigger trg_player_saves_updated_at
  before update on public.player_saves
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. SAFE PUBLIC LEADERBOARD RPC (non-PII columns only)
-- ============================================================================
create or replace function public.get_global_leaderboard(p_limit integer default 50)
returns table (
  id uuid,
  player_name text,
  score integer,
  first_try_wins integer,
  total_wins integer,
  best_streak integer,
  clan_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.player_name,
    p.score,
    p.first_try_wins,
    p.total_wins,
    p.best_streak,
    cm.clan_id
  from public.player_profiles p
  left join public.clan_members cm on cm.user_id = p.id
  order by p.score desc, p.first_try_wins desc
  limit least(greatest(p_limit, 1), 100);
$$;

revoke all on function public.get_global_leaderboard(integer) from public;
grant execute on function public.get_global_leaderboard(integer) to anon, authenticated;
