-- Bike Match: Traffic Puzzle — Migration 004 (Realtime Clan Quick Chat, Atomic Heart Donations & Streak Rivals)

-- 1. Clan Quick Chats table (bounded message length, FK indexes, RLS scoped to clan members)
create table if not exists public.clan_quick_chats (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.clans(id) on delete cascade,
  sender_id uuid not null references public.player_profiles(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 32),
  message text not null check (char_length(message) between 1 and 120),
  created_at timestamptz not null default now()
);

create index if not exists idx_clan_quick_chats_clan_created
  on public.clan_quick_chats (clan_id, created_at desc);

create index if not exists idx_clan_quick_chats_sender_id
  on public.clan_quick_chats (sender_id);

alter table public.clan_quick_chats enable row level security;

drop policy if exists "Clan members read quick chats" on public.clan_quick_chats;
create policy "Clan members read quick chats" on public.clan_quick_chats
  for select to authenticated
  using (
    exists (
      select 1 from public.clan_members cm
      where cm.clan_id = clan_quick_chats.clan_id
        and cm.user_id = (select auth.uid())
    )
  );

drop policy if exists "Clan members post own quick chats" on public.clan_quick_chats;
create policy "Clan members post own quick chats" on public.clan_quick_chats
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.clan_members cm
      where cm.clan_id = clan_quick_chats.clan_id
        and cm.user_id = (select auth.uid())
    )
  );

-- 2. Donation deduplication table (prevents duplicate heart donations / coin farming)
create table if not exists public.clan_heart_donations (
  request_id uuid not null references public.clan_heart_requests(id) on delete cascade,
  donor_id uuid not null references public.player_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, donor_id)
);

create index if not exists idx_clan_heart_donations_donor_id
  on public.clan_heart_donations (donor_id);

alter table public.clan_heart_donations enable row level security;

drop policy if exists "Users read own heart donations" on public.clan_heart_donations;
create policy "Users read own heart donations" on public.clan_heart_donations
  for select to authenticated
  using (donor_id = (select auth.uid()));

-- 3. Atomic RPC: donate 1 heart to a clanmate's request and reward +15 Coins once
create or replace function public.donate_clan_heart(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_donor_id uuid := (select auth.uid());
  v_req public.clan_heart_requests%rowtype;
  v_inserted integer := 0;
begin
  if v_donor_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_req
  from public.clan_heart_requests
  where id = p_request_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_req.requester_id = v_donor_id then
    return jsonb_build_object('ok', false, 'reason', 'cannot_donate_self');
  end if;

  if not exists (
    select 1 from public.clan_members cm
    where cm.clan_id = v_req.clan_id
      and cm.user_id = v_donor_id
  ) then
    return jsonb_build_object('ok', false, 'reason', 'not_in_clan');
  end if;

  if v_req.hearts_received >= v_req.hearts_needed then
    return jsonb_build_object('ok', false, 'reason', 'request_full');
  end if;

  insert into public.clan_heart_donations (request_id, donor_id)
  values (p_request_id, v_donor_id)
  on conflict (request_id, donor_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('ok', false, 'reason', 'already_donated');
  end if;

  update public.clan_heart_requests
  set hearts_received = least(hearts_needed, hearts_received + 1)
  where id = p_request_id
  returning * into v_req;

  update public.player_profiles
  set coins = coins + 15,
      updated_at = now()
  where id = v_donor_id;

  insert into public.transactions (user_id, kind, coin_delta, metadata)
  values (
    v_donor_id,
    'clan_donate',
    15,
    jsonb_build_object('request_id', p_request_id, 'clan_id', v_req.clan_id)
  );

  return jsonb_build_object(
    'ok', true,
    'hearts_received', v_req.hearts_received,
    'hearts_needed', v_req.hearts_needed,
    'coin_reward', 15
  );
end;
$$;

revoke all on function public.donate_clan_heart(uuid) from public;
revoke execute on function public.donate_clan_heart(uuid) from anon;
grant execute on function public.donate_clan_heart(uuid) to authenticated;

-- 4. RPC: Streak Race rivals list (non-sensitive display name + current streak)
create or replace function public.get_streak_rivals(p_limit integer default 5)
returns table (
  id uuid,
  player_name text,
  streak integer,
  best_streak integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.player_name,
    p.streak,
    p.best_streak
  from public.player_profiles p
  order by p.streak desc, p.best_streak desc, p.score desc
  limit greatest(1, least(coalesce(p_limit, 5), 25));
$$;

revoke all on function public.get_streak_rivals(integer) from public;
grant execute on function public.get_streak_rivals(integer) to anon, authenticated;

-- 5. Enable Supabase Realtime for clan_quick_chats (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'clan_quick_chats'
  ) then
    alter publication supabase_realtime add table public.clan_quick_chats;
  end if;
end
$$;
