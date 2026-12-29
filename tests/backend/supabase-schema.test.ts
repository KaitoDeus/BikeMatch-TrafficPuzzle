import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const root = resolve(import.meta.dirname, '../..');

describe('Supabase Schema, RLS & Edge Functions', () => {
  const sql001 = readFileSync(resolve(root, 'supabase/migrations/001_initial_schema.sql'), 'utf8');
  const sql002 = readFileSync(
    resolve(root, 'supabase/migrations/002_postgres_best_practices.sql'),
    'utf8'
  );
  const sql004 = readFileSync(
    resolve(root, 'supabase/migrations/004_social_realtime.sql'),
    'utf8'
  );
  const sql005 = readFileSync(
    resolve(root, 'supabase/migrations/005_security_and_daily_challenge.sql'),
    'utf8'
  );
  const sql007 = readFileSync(
    resolve(root, 'supabase/migrations/007_ops_dashboard.sql'),
    'utf8'
  );
  const verifyWinFn = readFileSync(resolve(root, 'supabase/functions/verify-win/index.ts'), 'utf8');
  const verifyReceiptFn = readFileSync(
    resolve(root, 'supabase/functions/verify-receipt/index.ts'),
    'utf8'
  );
  const healthCheckFn = readFileSync(
    resolve(root, 'supabase/functions/health-check/index.ts'),
    'utf8'
  );

  it('001_initial_schema defines all required tables and views with RLS enabled', () => {
    const requiredTables = [
      'public.player_profiles',
      'public.player_saves',
      'public.transactions',
      'public.level_completions',
      'public.clans',
      'public.clan_members',
      'public.clan_heart_requests',
      'public.remote_levels',
      'public.iap_receipts',
    ];
    for (const tbl of requiredTables) {
      assert.match(sql001, new RegExp(`create table if not exists ${tbl.replace('.', '\\.')}`));
    }
    assert.match(sql001, /create or replace view public\.leaderboard_global/);
    assert.match(sql001, /enable row level security/);
  });

  it('002_postgres_best_practices adds FK indexes, cached (select auth.uid()) RLS, and leaderboard RPC', () => {
    const requiredIndexes = [
      'player_profiles_leaderboard_idx',
      'transactions_user_created_idx',
      'level_completions_user_created_idx',
      'clans_owner_id_idx',
      'clan_heart_requests_clan_created_idx',
      'clan_heart_requests_requester_id_idx',
      'iap_receipts_user_id_idx',
      'remote_levels_active_sort_idx',
    ];
    for (const idx of requiredIndexes) {
      assert.match(sql002, new RegExp(`create index if not exists ${idx}`));
    }
    assert.match(sql002, /\(select auth\.uid\(\)\)/);
    assert.match(sql002, /create or replace function public\.get_global_leaderboard/);
    assert.match(sql002, /set search_path = ''/);
  });

  it('Edge functions enforce auth.getUser(), CORS headers, and 401 when unauthorized', () => {
    for (const fnSource of [verifyWinFn, verifyReceiptFn]) {
      assert.match(fnSource, /authClient\.auth\.getUser\(\)/);
      assert.match(fnSource, /adminClient\s*=\s*createClient\(supabaseUrl,\s*serviceRoleKey\)/);
      assert.match(fnSource, /401/);
      assert.match(fnSource, /Access-Control-Allow-Origin/);
      assert.match(fnSource, /Deno\.serve/);
    }
    assert.match(verifyWinFn, /moveTraceHash/);
    assert.match(verifyReceiptFn, /ALLOW_MOCK_RECEIPTS/);
    assert.match(verifyReceiptFn, /501/);
  });

  it('004_social_realtime defines clan_quick_chats, atomic heart donations, streak rivals RPC, and Realtime', () => {
    assert.match(sql004, /create table if not exists public\.clan_quick_chats/);
    assert.match(sql004, /create table if not exists public\.clan_heart_donations/);
    assert.match(sql004, /idx_clan_quick_chats_clan_created/);
    assert.match(sql004, /\(select auth\.uid\(\)\)/);
    assert.match(sql004, /create or replace function public\.donate_clan_heart/);
    assert.match(sql004, /create or replace function public\.get_streak_rivals/);
    assert.match(sql004, /alter publication supabase_realtime add table public\.clan_quick_chats/);
  });

  it('005_security_and_daily_challenge fixes security_invoker view, creates levels bucket, and Daily Challenge RPC', () => {
    assert.match(sql005, /security_invoker = true/);
    assert.match(sql005, /insert into storage\.buckets.*'levels'/s);
    assert.match(sql005, /create table if not exists public\.daily_challenge_scores/);
    assert.match(sql005, /create or replace function public\.get_daily_leaderboard/);
    assert.match(verifyReceiptFn, /verifyStripeReceipt/);
    assert.match(verifyReceiptFn, /verifyGooglePlayReceipt/);
    assert.match(verifyReceiptFn, /verifyAppleReceipt/);
  });

  it('007_ops_dashboard defines service_health_logs, aggregate RPCs, and health-check Edge Function', () => {
    assert.match(sql007, /create table if not exists public\.service_health_logs/);
    assert.match(sql007, /enable row level security/);
    assert.match(sql007, /create or replace function public\.get_ops_summary/);
    assert.match(sql007, /create or replace function public\.get_level_funnel/);
    assert.match(healthCheckFn, /service_health_logs/);
    assert.match(healthCheckFn, /DISCORD_WEBHOOK_URL/);
    assert.match(healthCheckFn, /TELEGRAM_BOT_TOKEN/);
  });
});
