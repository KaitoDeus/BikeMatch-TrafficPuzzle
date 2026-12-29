-- Bike Match: Traffic Puzzle — Migration 008
-- RBAC & OWASP Top 10:2025 Security Hardening:
--   1. public.ops_user_roles (non-client-writable RBAC table: viewer | operator | owner)
--   2. public.ops_audit_logs (append-only security audit log, read by operator/owner)
--   3. public.has_ops_role(text[]) helper (rejects anon & is_anonymous JWTs, never trusts user_metadata)
--   4. Lock down service_health_logs, get_ops_summary(), get_level_funnel() to ops roles ONLY
--   5. Owner-only admin_list_ops_users() & admin_set_ops_role() with last-owner guard & audit trail
--   6. Fix public.clan_members privilege-escalation (no direct UPDATE, strict INSERT role/points check)

-- 1. RBAC Role Table
create table if not exists public.ops_user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('viewer', 'operator', 'owner')),
  granted_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ops_user_roles enable row level security;

-- 2. Immutable Security Audit Log
create table if not exists public.ops_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid null references auth.users(id) on delete set null,
  actor_role text not null,
  action text not null,
  target text null,
  outcome text not null check (outcome in ('allowed', 'denied', 'error')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ops_audit_logs_created_at
  on public.ops_audit_logs (created_at desc);

alter table public.ops_audit_logs enable row level security;

-- 3. Strict server-side RBAC check (never reads user_metadata; rejects anonymous sessions)
create or replace function public.has_ops_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    and exists (
      select 1
      from public.ops_user_roles r
      where r.user_id = (select auth.uid())
        and r.role = any(p_roles)
    );
$$;

revoke all on function public.has_ops_role(text[]) from public;
revoke execute on function public.has_ops_role(text[]) from anon;
grant execute on function public.has_ops_role(text[]) to authenticated;

-- 4. RLS Policies for ops_user_roles & ops_audit_logs (zero client write policies)
drop policy if exists "Ops users read own role or owner reads all" on public.ops_user_roles;
create policy "Ops users read own role or owner reads all" on public.ops_user_roles
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or public.has_ops_role(array['owner'])
  );

drop policy if exists "Operators and owners read audit logs" on public.ops_audit_logs;
create policy "Operators and owners read audit logs" on public.ops_audit_logs
  for select to authenticated
  using (public.has_ops_role(array['operator', 'owner']));

-- 5. Caller role lookup RPC
create or replace function public.get_my_ops_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then null
    when coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = true then null
    else (
      select r.role
      from public.ops_user_roles r
      where r.user_id = (select auth.uid())
      limit 1
    )
  end;
$$;

revoke all on function public.get_my_ops_role() from public;
revoke execute on function public.get_my_ops_role() from anon;
grant execute on function public.get_my_ops_role() to authenticated;

-- 6. Lock down service_health_logs (was public using (true))
drop policy if exists "Public read service health logs" on public.service_health_logs;
drop policy if exists "Ops roles read service health logs" on public.service_health_logs;
create policy "Ops roles read service health logs" on public.service_health_logs
  for select to authenticated
  using (public.has_ops_role(array['viewer', 'operator', 'owner']));

-- 7. Lock down ops summary & funnel RPCs (revoke anon + enforce role check inside body)
create or replace function public.get_ops_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_ops_role(array['viewer', 'operator', 'owner']) then
    raise exception 'Forbidden: ops role required' using errcode = '42501';
  end if;

  return jsonb_build_object(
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
end;
$$;

revoke all on function public.get_ops_summary() from public;
revoke execute on function public.get_ops_summary() from anon;
grant execute on function public.get_ops_summary() to authenticated;

create or replace function public.get_level_funnel()
returns table (
  level_file text,
  clears bigint,
  avg_moves numeric,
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
  select
    lc.level_file,
    count(*) as clears,
    round(avg(lc.moves), 1) as avg_moves,
    count(*) filter (where lc.first_try) as first_try_clears
  from public.level_completions lc
  group by lc.level_file
  order by lc.level_file asc;
end;
$$;

revoke all on function public.get_level_funnel() from public;
revoke execute on function public.get_level_funnel() from anon;
grant execute on function public.get_level_funnel() to authenticated;

-- 8. Owner-only role administration RPCs (with last-owner protection & audit logging)
create or replace function public.admin_list_ops_users()
returns table (
  user_id uuid,
  email text,
  role text,
  granted_by uuid,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_ops_role(array['owner']) then
    raise exception 'Forbidden: owner role required' using errcode = '42501';
  end if;

  return query
  select
    r.user_id,
    u.email::text,
    r.role,
    r.granted_by,
    r.created_at
  from public.ops_user_roles r
  left join auth.users u on u.id = r.user_id
  order by
    case r.role when 'owner' then 1 when 'operator' then 2 else 3 end,
    r.created_at asc;
end;
$$;

revoke all on function public.admin_list_ops_users() from public;
revoke execute on function public.admin_list_ops_users() from anon;
grant execute on function public.admin_list_ops_users() to authenticated;

create or replace function public.admin_set_ops_role(
  p_email text,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_target_id uuid;
  v_existing_role text;
  v_owner_count integer;
  v_clean_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.has_ops_role(array['owner']) then
    insert into public.ops_audit_logs (actor_id, actor_role, action, target, outcome, metadata)
    values (v_actor, 'unauthorized', 'ops_role_change', v_clean_email, 'denied', jsonb_build_object('requested_role', p_role));
    raise exception 'Forbidden: owner role required' using errcode = '42501';
  end if;

  if p_role not in ('viewer', 'operator', 'owner', 'revoke') then
    raise exception 'Invalid role specified' using errcode = '22023';
  end if;

  if v_clean_email = '' then
    return jsonb_build_object('ok', false, 'reason', 'email_required');
  end if;

  select id into v_target_id
  from auth.users
  where lower(email) = v_clean_email
    and coalesce(is_anonymous, false) = false
  limit 1;

  if v_target_id is null then
    return jsonb_build_object('ok', false, 'reason', 'user_not_found');
  end if;

  select role into v_existing_role from public.ops_user_roles where user_id = v_target_id;

  if v_existing_role = 'owner' and p_role <> 'owner' then
    select count(*) into v_owner_count from public.ops_user_roles where role = 'owner';
    if v_owner_count <= 1 then
      return jsonb_build_object('ok', false, 'reason', 'cannot_remove_last_owner');
    end if;
  end if;

  if p_role = 'revoke' then
    delete from public.ops_user_roles where user_id = v_target_id;
  else
    insert into public.ops_user_roles (user_id, role, granted_by, updated_at)
    values (v_target_id, p_role, v_actor, now())
    on conflict (user_id) do update
      set role = excluded.role,
          granted_by = excluded.granted_by,
          updated_at = now();
  end if;

  insert into public.ops_audit_logs (actor_id, actor_role, action, target, outcome, metadata)
  values (
    v_actor,
    'owner',
    case when p_role = 'revoke' then 'ops_role_revoke' else 'ops_role_grant' end,
    v_clean_email,
    'allowed',
    jsonb_build_object('new_role', p_role, 'previous_role', v_existing_role)
  );

  return jsonb_build_object('ok', true, 'user_id', v_target_id, 'role', p_role);
end;
$$;

revoke all on function public.admin_set_ops_role(text, text) from public;
revoke execute on function public.admin_set_ops_role(text, text) from anon;
grant execute on function public.admin_set_ops_role(text, text) to authenticated;

-- 9. Fix clan_members self-elevation (disallow direct UPDATE; restrict INSERT role & points)
drop policy if exists "Users join/leave own clan membership" on public.clan_members;
drop policy if exists "Users insert own clan membership" on public.clan_members;
drop policy if exists "Users delete own clan membership" on public.clan_members;

create policy "Users insert own clan membership" on public.clan_members
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and weekly_points = 0
    and (
      role = 'member'
      or (
        role = 'leader'
        and exists (
          select 1 from public.clans c
          where c.id = clan_id
            and c.owner_id = (select auth.uid())
        )
      )
    )
  );

create policy "Users delete own clan membership" on public.clan_members
  for delete to authenticated
  using ((select auth.uid()) = user_id);
