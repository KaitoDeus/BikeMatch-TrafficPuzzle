-- Bike Match: Traffic Puzzle — Initial Production Schema (Supabase / PostgreSQL)
-- Covers Phase A (Profiles, Cloud Saves, Economy Ledger, Anti-cheat Completions),
-- Phase B (Weekly/Global Leaderboard, Dynamic Clans/Guilds, Heart Requests, Remote Levels),
-- and Phase C (IAP Receipts & Entitlements).

create extension if not exists pgcrypto;

-- 1. Player Profiles (linked to auth.users, supports Anonymous Guest -> Google/Apple Link Identity)
create table if not exists public.player_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  player_name text not null default 'Player One',
  avatar_id text not null default 'guest',
  auth_provider text not null default 'guest', -- 'guest' | 'google' | 'apple'
  coins integer not null default 450 check (coins >= 0),
  hearts integer not null default 5 check (hearts >= 0 and hearts <= 10),
  max_hearts integer not null default 5,
  next_heart_at timestamptz null,
  score integer not null default 0 check (score >= 0),
  streak integer not null default 0 check (streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  total_wins integer not null default 0 check (total_wins >= 0),
  first_try_wins integer not null default 0 check (first_try_wins >= 0),
  equipped_scooter text not null default 'blue',
  home_backdrop text not null default 'hanoi',
  no_ads_owned boolean not null default false,
  tour_pass_owned boolean not null default false,
  tutorial_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Cloud Save Snapshots (Hybrid Local-First + Cloud Sync)
create table if not exists public.player_saves (
  user_id uuid primary key references public.player_profiles(id) on delete cascade,
  schema_version integer not null default 1,
  cleared_files jsonb not null default '[]'::jsonb,
  failed_files jsonb not null default '[]'::jsonb,
  boosters jsonb not null default '{"undo":3,"shuffle":2,"reserve":3,"magnet":2}'::jsonb,
  claimed_streak_tiers jsonb not null default '[]'::jsonb,
  seen_tips jsonb not null default '[]'::jsonb,
  snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Economy Ledger (immutable audit log for coins/boosters/IAP)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.player_profiles(id) on delete cascade,
  kind text not null, -- 'level_win' | 'shop_purchase' | 'rewarded_ad' | 'iap' | 'clan_donate' | 'clan_create'
  coin_delta integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. Server-validated Level Completions
create table if not exists public.level_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.player_profiles(id) on delete cascade,
  level_file text not null,
  moves integer not null check (moves > 0),
  duration_sec integer not null check (duration_sec >= 0),
  move_trace_hash text null,
  first_try boolean not null default false,
  coins_awarded integer not null default 0,
  created_at timestamptz not null default now()
);

-- 5. Dynamic Clans / Guilds
create table if not exists public.clans (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  motto text not null default 'Fast lane riders · Daily heart gifts',
  badge text not null default '🛵',
  min_level integer not null default 6,
  max_members integer not null default 30,
  owner_id uuid null references public.player_profiles(id) on delete set null,
  weekend_wins integer not null default 0,
  weekend_goal integer not null default 25,
  created_at timestamptz not null default now()
);

create table if not exists public.clan_members (
  clan_id uuid not null references public.clans(id) on delete cascade,
  user_id uuid not null references public.player_profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'co_leader', 'member')),
  weekly_points integer not null default 0,
  joined_at timestamptz not null default now(),
  primary key (clan_id, user_id),
  unique (user_id)
);

create table if not exists public.clan_heart_requests (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.clans(id) on delete cascade,
  requester_id uuid not null references public.player_profiles(id) on delete cascade,
  requester_name text not null,
  hearts_received integer not null default 0,
  hearts_needed integer not null default 5,
  created_at timestamptz not null default now()
);

-- 6. Weekly & Global Leaderboard View
create or replace view public.leaderboard_global as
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
limit 100;

-- 7. Remote Level Metadata (for Anti-Cheat min_moves & CDN delivery)
create table if not exists public.remote_levels (
  level_file text primary key,
  title text not null,
  min_moves integer not null check (min_moves > 0),
  storage_path text not null,
  is_active boolean not null default true,
  sort_order integer not null default 1
);

-- 8. IAP Receipt Verification Log
create table if not exists public.iap_receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.player_profiles(id) on delete cascade,
  platform text not null check (platform in ('android', 'ios', 'web_stripe')),
  product_id text not null,
  transaction_token text unique not null,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- Row Level Security (RLS)
alter table public.player_profiles enable row level security;
alter table public.player_saves enable row level security;
alter table public.transactions enable row level security;
alter table public.level_completions enable row level security;
alter table public.clans enable row level security;
alter table public.clan_members enable row level security;
alter table public.clan_heart_requests enable row level security;
alter table public.iap_receipts enable row level security;

drop policy if exists "Users read own profile" on public.player_profiles;
create policy "Users read own profile" on public.player_profiles
  for select using (auth.uid() = id);
drop policy if exists "Users update own profile" on public.player_profiles;
create policy "Users update own profile" on public.player_profiles
  for update using (auth.uid() = id);
drop policy if exists "Users insert own profile" on public.player_profiles;
create policy "Users insert own profile" on public.player_profiles
  for insert with check (auth.uid() = id);

drop policy if exists "Users manage own save" on public.player_saves;
create policy "Users manage own save" on public.player_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users read own transactions" on public.transactions;
create policy "Users read own transactions" on public.transactions
  for select using (auth.uid() = user_id);

drop policy if exists "Public read clans" on public.clans;
create policy "Public read clans" on public.clans
  for select using (true);
drop policy if exists "Authenticated create clan" on public.clans;
create policy "Authenticated create clan" on public.clans
  for insert with check (auth.uid() = owner_id);

drop policy if exists "Public read clan members" on public.clan_members;
create policy "Public read clan members" on public.clan_members
  for select using (true);
drop policy if exists "Users join/leave own clan membership" on public.clan_members;
create policy "Users join/leave own clan membership" on public.clan_members
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Clan members read/create heart requests" on public.clan_heart_requests;
create policy "Clan members read/create heart requests" on public.clan_heart_requests
  for select using (true);
drop policy if exists "Users create own heart requests" on public.clan_heart_requests;
create policy "Users create own heart requests" on public.clan_heart_requests
  for insert with check (auth.uid() = requester_id);
