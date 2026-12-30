import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const root = resolve(import.meta.dirname, '../..');

describe('OWASP Top 10:2025 RBAC & Security Controls', () => {
  const sql008 = readFileSync(
    resolve(root, 'supabase/migrations/008_rbac_and_security_hardening.sql'),
    'utf8',
  );
  const healthFn = readFileSync(
    resolve(root, 'supabase/functions/health-check/index.ts'),
    'utf8',
  );
  const verifyWinFn = readFileSync(
    resolve(root, 'supabase/functions/verify-win/index.ts'),
    'utf8',
  );
  const verifyReceiptFn = readFileSync(
    resolve(root, 'supabase/functions/verify-receipt/index.ts'),
    'utf8',
  );
  const vercelJson = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8')) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  const dashAuth = readFileSync(resolve(root, 'src/dashboard/auth.ts'), 'utf8');
  const dashSources = readFileSync(resolve(root, 'src/dashboard/data-sources.ts'), 'utf8');
  const dashCharts = readFileSync(resolve(root, 'src/dashboard/charts.ts'), 'utf8');
  const heartbeatYml = readFileSync(resolve(root, '.github/workflows/ops-heartbeat.yml'), 'utf8');

  it('008 migration enforces least-privilege RBAC, blocks anonymous JWTs, and locks ops RPCs', () => {
    const codeOnly = sql008.replace(/--.*$/gm, '');
    assert.match(codeOnly, /create table if not exists public\.ops_user_roles/);
    assert.match(codeOnly, /create table if not exists public\.ops_audit_logs/);
    assert.match(codeOnly, /check \(role in \('viewer', 'operator', 'owner'\)\)/);
    assert.match(codeOnly, /is_anonymous/);
    assert.doesNotMatch(codeOnly, /user_metadata/i);
    assert.match(sql008, /drop policy if exists "Public read service health logs"/);
    assert.match(sql008, /revoke execute on function public\.get_ops_summary\(\) from anon/);
    assert.match(sql008, /revoke execute on function public\.get_level_funnel\(\) from anon/);
    assert.match(sql008, /revoke execute on function public\.admin_list_ops_users\(\) from anon/);
    assert.match(sql008, /revoke execute on function public\.admin_set_ops_role\(text, text\) from anon/);
    assert.match(sql008, /cannot_remove_last_owner/);
  });

  it('008 migration eliminates clan_members self-elevation via direct UPDATE', () => {
    assert.match(sql008, /drop policy if exists "Users join\/leave own clan membership" on public\.clan_members/);
    assert.match(sql008, /weekly_points = 0/);
    assert.doesNotMatch(sql008, /for update[\s\S]*on public\.clan_members/i);
  });

  it('Edge Functions enforce CORS allowlist, timing-safe cron auth, RBAC, and hide raw errors', () => {
    for (const src of [healthFn, verifyWinFn, verifyReceiptFn]) {
      assert.doesNotMatch(src, /'Access-Control-Allow-Origin':\s*'\*'/);
      assert.doesNotMatch(src, /String\(err\)/);
      assert.match(src, /ALLOWED_ORIGINS/);
    }
    assert.match(healthFn, /timingSafeEqual/);
    assert.match(healthFn, /OPS_CRON_SECRET/);
    assert.match(healthFn, /is_anonymous/);
    assert.match(healthFn, /ops_user_roles/);
    assert.match(healthFn, /ops_audit_logs/);
    assert.match(healthFn, /403/);
  });

  it('vercel.json configures CSP (no unsafe-inline), HSTS, X-Frame-Options, nosniff, and no-store', () => {
    const globalHeaders = Object.fromEntries(
      vercelJson.headers.find((h) => h.source === '/(.*)')?.headers.map((x) => [x.key, x.value]) ?? [],
    );
    const dashHeaders = Object.fromEntries(
      vercelJson.headers.find((h) => h.source === '/dashboard.html')?.headers.map((x) => [x.key, x.value]) ?? [],
    );
    assert.equal(globalHeaders['X-Frame-Options'], 'DENY');
    assert.equal(globalHeaders['X-Content-Type-Options'], 'nosniff');
    assert.match(globalHeaders['Strict-Transport-Security'] ?? '', /max-age=/);
    assert.match(dashHeaders['Content-Security-Policy'] ?? '', /frame-ancestors 'none'/);
    assert.doesNotMatch(dashHeaders['Content-Security-Policy'] ?? '', /unsafe-inline|unsafe-eval/);
    assert.equal(dashHeaders['Cache-Control'], 'no-store');
  });

  it('Dashboard client isolates sessionStorage, sanitizes URLs, and avoids inline styles', () => {
    assert.match(dashAuth, /sessionStorage/);
    assert.doesNotMatch(dashAuth, /localStorage/);
    assert.match(dashSources, /sanitizeExternalUrl/);
    assert.doesNotMatch(dashCharts, /style="/);
    assert.doesNotMatch(heartbeatYml, /curl.*health-check"\s*$/m);
    assert.match(heartbeatYml, /x-ops-cron-secret:\s*\$OPS_CRON_SECRET/);
  });

  it('009 migration locks level_attempts & get_level_funnel_v2 to authenticated ops roles', () => {
    const sql009 = readFileSync(
      resolve(root, 'supabase/migrations/009_level_attempts_and_publish.sql'),
      'utf8',
    );
    const codeOnly = sql009.replace(/--.*$/gm, '');
    assert.match(codeOnly, /create table if not exists public\.level_attempts/);
    assert.match(codeOnly, /outcome in \('win', 'fail', 'abandon'\)/);
    assert.match(codeOnly, /enable row level security/);
    assert.match(codeOnly, /has_ops_role\(array\['viewer', 'operator', 'owner'\]\)/);
    assert.match(codeOnly, /revoke select, insert, update, delete on table public\.level_attempts from anon/);
    assert.match(codeOnly, /revoke execute on function public\.get_level_funnel_v2\(\) from anon/);
    assert.match(codeOnly, /grant execute on function public\.get_level_funnel_v2\(\) to authenticated/);
  });

  it('publish-level Edge Function enforces RBAC, CORS allowlist, game schema parity, and audit logging', () => {
    const pubFn = readFileSync(
      resolve(root, 'supabase/functions/publish-level/index.ts'),
      'utf8',
    );
    assert.doesNotMatch(pubFn, /'Access-Control-Allow-Origin':\s*'\*'/);
    assert.match(pubFn, /ALLOWED_ORIGINS/);
    assert.match(pubFn, /is_anonymous/);
    assert.match(pubFn, /ops_user_roles/);
    assert.match(pubFn, /\['operator', 'owner'\]/);
    assert.match(pubFn, /new Set\(\['up', 'down', 'left', 'right'\]\)/);
    assert.match(pubFn, /levelFile number must match level\.id/);
    assert.match(pubFn, /lockedByKey/);
    assert.match(pubFn, /action:\s*'level_publish'/);
  });
});
