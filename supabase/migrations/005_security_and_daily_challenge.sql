-- Bike Match: Traffic Puzzle — Migration 005
-- Fixes security_definer_view advisor ERROR on public.leaderboard_global,
-- creates the public `levels` Storage bucket for remote level packs (VITE_REMOTE_LEVELS_URL),
-- and adds Daily Challenge leaderboard storage & RPC.

-- 1. Switch public.leaderboard_global to SECURITY INVOKER (fixes Supabase linter 0010 ERROR)
create or replace view public.leaderboard_global
with (security_invoker = true) as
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

-- 2. Public Storage bucket `levels` for remote CDN level packs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('levels', 'levels', true, 1048576, array['application/json'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read level packs" on storage.objects;
create policy "Public read level packs" on storage.objects
  for select
  using (bucket_id = 'levels');

-- 3. Daily Challenge scores table + RLS + index + leaderboard RPC
create table if not exists public.daily_challenge_scores (
  id uuid primary key default gen_random_uuid(),
  challenge_date date not null,
  user_id uuid not null references public.player_profiles(id) on delete cascade,
  player_name text not null check (char_length(player_name) between 1 and 32),
  moves integer not null check (moves > 0),
  duration_sec integer not null check (duration_sec >= 0),
  completed_at timestamptz not null default now(),
  unique (challenge_date, user_id)
);

create index if not exists idx_daily_challenge_date_rank
  on public.daily_challenge_scores (challenge_date, moves asc, duration_sec asc);

create index if not exists idx_daily_challenge_user_id
  on public.daily_challenge_scores (user_id);

alter table public.daily_challenge_scores enable row level security;

drop policy if exists "Public read daily challenge scores" on public.daily_challenge_scores;
create policy "Public read daily challenge scores" on public.daily_challenge_scores
  for select
  using (true);

drop policy if exists "Users insert own daily challenge score" on public.daily_challenge_scores;
create policy "Users insert own daily challenge score" on public.daily_challenge_scores
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create or replace function public.get_daily_leaderboard(
  p_challenge_date date default current_date,
  p_limit integer default 25
)
returns table (
  user_id uuid,
  player_name text,
  moves integer,
  duration_sec integer,
  completed_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    d.user_id,
    d.player_name,
    d.moves,
    d.duration_sec,
    d.completed_at
  from public.daily_challenge_scores d
  where d.challenge_date = p_challenge_date
  order by d.moves asc, d.duration_sec asc, d.completed_at asc
  limit greatest(1, least(coalesce(p_limit, 25), 100));
$$;

revoke all on function public.get_daily_leaderboard(date, integer) from public;
grant execute on function public.get_daily_leaderboard(date, integer) to anon, authenticated;
