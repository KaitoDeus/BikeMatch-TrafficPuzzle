-- Bike Match: Traffic Puzzle — Migration 003 (Real Clans Data, Member Count RPC & Realtime)
-- 1. Seed starter Vietnam Rider Clans into public.clans (idempotent)
insert into public.clans (slug, name, motto, badge, min_level, max_members)
values
  ('saigon-scooters', 'Saigon Scooters', 'Fast lane riders · Daily heart gifts', '🛵', 6, 30),
  ('hanoi-riders', 'Hanoi Old Quarter', 'Steady puzzle solvers · Zero deadlocks', '🏮', 6, 30),
  ('danang-coastal', 'Danang Coastal', 'Weekend Streak Race champions', '🌊', 6, 30),
  ('hue-citadel', 'Hue Citadel Club', 'Barrier maze specialists', '🏯', 6, 30),
  ('nhatrang-bay', 'Nha Trang Bay', 'Coastal cruisers · Friendly daily gifts', '🏖️', 6, 30),
  ('phuquoc-express', 'Phu Quoc Express', 'Island pros · Key Tunnel masters', '🌴', 6, 30)
on conflict (slug) do nothing;

-- 2. RPC returning real Clans with live member counts & aggregated player scores
create or replace function public.get_clans_leaderboard()
returns table (
  id uuid,
  slug text,
  name text,
  motto text,
  badge text,
  max_members integer,
  member_count bigint,
  total_score bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.slug,
    c.name,
    c.motto,
    c.badge,
    c.max_members,
    count(cm.user_id) as member_count,
    coalesce(sum(p.score), 0) as total_score
  from public.clans c
  left join public.clan_members cm on cm.clan_id = c.id
  left join public.player_profiles p on p.id = cm.user_id
  group by c.id, c.slug, c.name, c.motto, c.badge, c.max_members
  order by total_score desc, member_count desc, c.created_at asc;
$$;

revoke all on function public.get_clans_leaderboard() from public;
grant execute on function public.get_clans_leaderboard() to anon, authenticated;

-- 3. Enable Supabase Realtime on player_profiles, clans, clan_members, clan_heart_requests
do $$
declare
  tbl text;
begin
  foreach tbl in array array['player_profiles', 'clans', 'clan_members', 'clan_heart_requests'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end
$$;
