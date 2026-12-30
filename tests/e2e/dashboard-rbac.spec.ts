import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { expect, test, type Page } from '@playwright/test';

const SAVE_SHOTS = process.env.SAVE_ADMIN_SHOTS === '1';
const SHOTS_DIR = resolve(import.meta.dirname, '../../test-results/admin-qa');
if (SAVE_SHOTS) mkdirSync(SHOTS_DIR, { recursive: true });

const NOW = Date.now();
const MOCK_HEALTH_LOGS = Array.from({ length: 12 }, (_, idx) => {
  const ts = new Date(NOW - (12 - idx) * 60_000).toISOString();
  return [
    { id: `v-${idx}`, service_name: 'vercel_web', target_url: 'https://bikematch-trafficpuzzle.vercel.app/', status_code: 200, latency_ms: 140 + (idx % 5) * 35, ok: true, error_message: null, checked_at: ts },
    { id: `p-${idx}`, service_name: 'github_pages', target_url: 'https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/', status_code: 200, latency_ms: 110 + (idx % 4) * 20, ok: true, error_message: null, checked_at: ts },
    { id: `b-${idx}`, service_name: 'levels_bucket', target_url: 'https://mock-ops.supabase.co/storage/v1/object/public/levels/manifest.json', status_code: 200, latency_ms: 90 + (idx % 3) * 15, ok: true, error_message: null, checked_at: ts },
    { id: `a-${idx}`, service_name: 'supabase_api', target_url: 'https://mock-ops.supabase.co/rest/v1/', status_code: 200, latency_ms: 42 + (idx % 4) * 8, ok: true, error_message: null, checked_at: ts },
  ];
}).flat().reverse();

const MOCK_AUDIT_LOGS = [
  { id: 'au-1', actor_id: 'u-1', actor_role: 'owner', action: 'ops_role_grant', target: 'ops@example.com', outcome: 'allowed', metadata: {}, created_at: new Date(NOW - 30_000).toISOString() },
  { id: 'au-2', actor_id: 'u-2', actor_role: 'operator', action: 'health_probe', target: '4_services', outcome: 'allowed', metadata: {}, created_at: new Date(NOW - 120_000).toISOString() },
  { id: 'au-3', actor_id: null, actor_role: 'anonymous', action: 'health_probe', target: 'unknown', outcome: 'denied', metadata: {}, created_at: new Date(NOW - 240_000).toISOString() },
  { id: 'au-4', actor_id: 'u-1', actor_role: 'owner', action: 'level_publish', target: 'level-26.json', outcome: 'allowed', metadata: {}, created_at: new Date(NOW - 360_000).toISOString() },
  { id: 'au-5', actor_id: 'u-2', actor_role: 'operator', action: 'level_publish', target: 'level-27.json', outcome: 'error', metadata: {}, created_at: new Date(NOW - 480_000).toISOString() },
];

const MOCK_FUNNEL = [
  { level_file: 'level-1.json', clears: 20, fails: 2, abandons: 3, drop_off_pct: 20.0, avg_moves: 10.4, avg_duration_sec: 28.2, first_try_clears: 15 },
  { level_file: 'level-2.json', clears: 12, fails: 6, abandons: 2, drop_off_pct: 40.0, avg_moves: 16.5, avg_duration_sec: 54.0, first_try_clears: 6 },
];

const MOCK_USERS = [
  { user_id: 'u-1', email: 'owner@bikematch.dev', role: 'owner', granted_by: null, created_at: new Date(NOW - 86_400_000).toISOString() },
  { user_id: 'u-2', email: 'op@bikematch.dev', role: 'operator', granted_by: 'u-1', created_at: new Date(NOW - 43_200_000).toISOString() },
];

interface MockConfig {
  role: 'viewer' | 'operator' | 'owner' | null;
  email?: string;
  isAnonymous?: boolean;
  onPublish?: (body: unknown) => void;
  onSetRole?: (body: unknown) => void;
}

async function setupMocks(page: Page, cfg: MockConfig): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const txt = m.text();
      if (!txt.includes('fonts.googleapis') && !txt.includes('fonts.gstatic')) {
        errors.push(`console.error: ${txt}`);
      }
    }
  });

  await page.route('https://api.github.com/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/actions/runs')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow_runs: [
            {
              id: 101,
              name: 'CI / TypeScript, Build & Solver',
              status: 'completed',
              conclusion: 'success',
              head_branch: 'main',
              head_sha: 'abc1234',
              html_url: 'javascript:alert(1)',
              updated_at: new Date(NOW - 300_000).toISOString(),
            },
          ],
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          number: 42,
          title: '<img src=x onerror=window.__xss=1>XSS Test Issue',
          html_url: 'javascript:alert(2)',
          state: 'open',
          updated_at: new Date(NOW - 600_000).toISOString(),
        },
      ]),
    });
  });

  await page.route('https://mock-ops.supabase.co/**', async (route) => {
    const url = route.request().url();
    const req = route.request();
    if (url.includes('/auth/v1/token')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'mock-jwt-token',
          refresh_token: 'mock-refresh-token',
          expires_in: 3600,
          user: {
            id: 'u-1',
            email: cfg.email ?? 'admin@bikematch.dev',
            is_anonymous: Boolean(cfg.isAnonymous),
          },
        }),
      });
    }
    if (url.includes('/auth/v1/logout')) {
      return route.fulfill({ status: 204, body: '' });
    }
    if (url.includes('/rpc/get_my_ops_role')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(cfg.role),
      });
    }
    if (url.includes('/rpc/get_ops_summary')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          total_players: 18,
          active_24h: 7,
          total_wins: 94,
          total_clans: 3,
          total_daily_scores: 22,
          daily_today_count: 5,
          uptime_24h_pct: 100,
          avg_latency_ms: 112,
          last_check_at: new Date(NOW - 45_000).toISOString(),
        }),
      });
    }
    if (url.includes('/rest/v1/service_health_logs')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_HEALTH_LOGS) });
    }
    if (url.includes('/rpc/get_level_funnel_v2')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_FUNNEL) });
    }
    if (url.includes('/rest/v1/ops_audit_logs')) {
      if (cfg.role === 'viewer' || !cfg.role) return route.fulfill({ status: 403, body: '{}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_AUDIT_LOGS) });
    }
    if (url.includes('/rpc/admin_list_ops_users')) {
      if (cfg.role !== 'owner') return route.fulfill({ status: 403, body: '{}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_USERS) });
    }
    if (url.includes('/rpc/admin_set_ops_role')) {
      if (cfg.role !== 'owner') return route.fulfill({ status: 403, body: '{}' });
      cfg.onSetRole?.(JSON.parse(req.postData() ?? '{}'));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    }
    if (url.includes('/functions/v1/health-check')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    }
    if (url.includes('/functions/v1/publish-level')) {
      if (cfg.role !== 'operator' && cfg.role !== 'owner') {
        return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'Forbidden' }) });
      }
      cfg.onPublish?.(JSON.parse(req.postData() ?? '{}'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, levelFile: 'level-26.json', manifestCount: 26, minMoves: 9 }),
      });
    }
    return route.fulfill({ status: 404, body: '{}' });
  });

  return errors;
}

async function signIn(page: Page, email = 'admin@bikematch.dev'): Promise<void> {
  await page.goto('/dashboard.html');
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', 'test-password-123');
  await page.click('#btn-auth-submit');
}

test('Unauthenticated gate blocks dashboard and toggles EN/VI cleanly', async ({ page }) => {
  const errors = await setupMocks(page, { role: null });
  await page.goto('/dashboard.html');
  await expect(page.locator('#auth-gate')).toBeVisible();
  await expect(page.locator('#dash-app')).toBeHidden();
  await page.click('#btn-auth-lang');
  await expect(page.locator('#auth-title')).toHaveText('Đăng nhập bảng điều hành');
  if (SAVE_SHOTS) await page.screenshot({ path: resolve(SHOTS_DIR, 'state-unauth-vi.png') });
  expect(errors).toEqual([]);
});

test('Non-ops account receives Access Denied screen', async ({ page }) => {
  const errors = await setupMocks(page, { role: null, email: 'guest@bikematch.dev' });
  await signIn(page, 'guest@bikematch.dev');
  await expect(page.locator('#auth-denied-view')).toBeVisible();
  await expect(page.locator('#auth-denied-email')).toHaveText('guest@bikematch.dev');
  await expect(page.locator('#dash-app')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Viewer role gets read-only telemetry with editor, access, and probe hidden', async ({ page }) => {
  const errors = await setupMocks(page, { role: 'viewer', email: 'viewer@bikematch.dev' });
  await signIn(page, 'viewer@bikematch.dev');
  await expect(page.locator('#dash-app')).toBeVisible();
  await expect(page.locator('#ops-role-badge')).toHaveText('viewer');
  await expect(page.locator('#btn-run-probe')).toBeHidden();
  await expect(page.locator('#access')).toBeHidden();
  await expect(page.locator('#editor')).toBeHidden();
  await expect(page.locator('#nav-link-editor')).toBeHidden();
  await expect(page.locator('#nav-link-access')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Operator validates, solves, publishes in Level Editor & filters Audit Log', async ({ page }) => {
  let publishedPayload: unknown = null;
  const errors = await setupMocks(page, {
    role: 'operator',
    email: 'op@bikematch.dev',
    onPublish: (b) => { publishedPayload = b; },
  });
  await signIn(page, 'op@bikematch.dev');
  await expect(page.locator('#ops-role-badge')).toHaveText('operator');
  await expect(page.locator('#btn-run-probe')).toBeVisible();
  await expect(page.locator('#editor')).toBeVisible();
  await expect(page.locator('.admin-role-block')).toHaveCount(0);

  // Level Analytics enriched columns from get_level_funnel_v2
  const l1Row = page.locator('#levels-table-wrap tbody tr').first();
  await expect(l1Row).toContainText('20');
  await expect(l1Row).toContainText('20.0%');
  await expect(l1Row).toContainText('28s');

  // Audit Log search & filter chips
  await expect(page.locator('#audit-count-meta')).toHaveText('5/5');
  await page.click('[data-audit-filter="denied"]');
  await expect(page.locator('#audit-count-meta')).toHaveText('1/5');
  await page.click('[data-audit-filter="level_publish"]');
  await expect(page.locator('#audit-count-meta')).toHaveText('2/5');
  await page.fill('#audit-search-input', 'level-27');
  await expect(page.locator('#audit-count-meta')).toHaveText('1/5');
  await page.fill('#audit-search-input', 'does-not-exist');
  await expect(page.locator('#audit-table-wrap')).toContainText('No audit events match');
  await page.click('#btn-reset-audit-filter');
  await expect(page.locator('#audit-count-meta')).toHaveText('5/5');

  // Visual Level Editor: Validate & Solve L26 template -> SOLVABLE -> Publish
  const publishBtn = page.locator('#btn-ed-publish');
  await expect(publishBtn).toBeDisabled();
  await page.click('#btn-ed-validate');
  await expect(page.locator('#editor-solve-result')).toContainText('SOLVABLE');
  await expect(publishBtn).toBeEnabled();
  await publishBtn.click();
  await expect(page.locator('#dash-toast')).toContainText('level-26.json published');
  expect(publishedPayload).toMatchObject({ levelFile: 'level-26.json', minMoves: 9 });

  if (SAVE_SHOTS) {
    await page.locator('#editor').scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(SHOTS_DIR, 'state-operator-editor-1440-en.png') });
  }
  expect(errors).toEqual([]);
});

test('Owner handles RBAC, XSS escaping, VI latency axis labels, tooltip, and mobile 390px', async ({ page }) => {
  let rolePayload: unknown = null;
  const errors = await setupMocks(page, {
    role: 'owner',
    email: 'owner@bikematch.dev',
    onSetRole: (b) => { rolePayload = b; },
  });
  await signIn(page, 'owner@bikematch.dev');
  await expect(page.locator('#ops-role-badge')).toHaveText('owner');
  await expect(page.locator('#form-grant-role')).toBeVisible();

  // XSS & javascript: URL sanitization checks
  const xssFlag = await page.evaluate(() => Boolean((window as unknown as { __xss?: number }).__xss));
  expect(xssFlag).toBe(false);
  await expect(page.locator('#issues-list')).toContainText('<img src=x');
  await expect(page.locator('#issues-list a.issue-title')).toHaveAttribute('href', '#');
  await expect(page.locator('#workflows-list a').first()).toHaveAttribute('href', '#');

  // Role grant submits to admin_set_ops_role
  await page.fill('#input-role-email', 'newop@bikematch.dev');
  await page.selectOption('#select-role-value', 'operator');
  await page.click('#form-grant-role button[type="submit"]');
  await expect(page.locator('#dash-toast')).toContainText('Assigned operator');
  expect(rolePayload).toEqual({ p_email: 'newop@bikematch.dev', p_role: 'operator' });

  // Switch to Vietnamese and verify localized latency axis labels
  await page.click('#btn-dash-lang');
  await expect(page.locator('#latency-chart-wrap')).toContainText('Cũ nhất (28)');
  await expect(page.locator('#latency-chart-wrap')).toContainText('Mới nhất');
  if (SAVE_SHOTS) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: resolve(SHOTS_DIR, 'state-owner-overview-1440-vi.png') });
    await page.locator('#access').scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(SHOTS_DIR, 'state-owner-audit-1440-vi.png') });
  }

  // Hover tooltip on level bar remains visible
  const bar = page.locator('.lvl-bar-group').first();
  await bar.scrollIntoViewIfNeeded();
  await bar.hover();
  await expect(page.locator('#dash-tooltip')).toBeVisible();

  // Mobile 390×844 responsiveness (no horizontal page overflow)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(2);
  if (SAVE_SHOTS) {
    await page.screenshot({ path: resolve(SHOTS_DIR, 'state-owner-390-vi.png') });
    await page.locator('#editor').scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(SHOTS_DIR, 'state-owner-editor-390-vi.png') });
  }
  expect(errors).toEqual([]);
});
