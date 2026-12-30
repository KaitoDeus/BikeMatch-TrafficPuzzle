import { getOpsSupabaseEnv, type OpsRole } from './auth.ts';

export const REPO_SLUG = 'KaitoDeus/BikeMatch-TrafficPuzzle';

export interface OpsSummary {
  total_players: number;
  active_24h: number;
  total_wins: number;
  total_clans: number;
  total_daily_scores: number;
  daily_today_count: number;
  uptime_24h_pct: number;
  avg_latency_ms: number;
  last_check_at: string | null;
}

export interface HealthLogRow {
  id: string;
  service_name: string;
  target_url: string;
  status_code: number | null;
  latency_ms: number;
  ok: boolean;
  error_message: string | null;
  checked_at: string;
}

export interface LevelFunnelRow {
  level_file: string;
  clears: number;
  fails: number;
  abandons: number;
  drop_off_pct: number;
  avg_moves: number;
  avg_duration_sec: number;
  first_try_clears: number;
}

export interface OpsAuditLogRow {
  id: string;
  actor_id: string | null;
  actor_role: string;
  action: string;
  target: string | null;
  outcome: 'allowed' | 'denied' | 'error';
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface OpsUserRoleRow {
  user_id: string;
  email: string | null;
  role: OpsRole;
  granted_by: string | null;
  created_at: string;
}

export interface GitHubWorkflowRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  head_branch: string;
  head_sha: string;
  html_url: string;
  updated_at: string;
}

export interface GitHubIssueItem {
  number: number;
  title: string;
  html_url: string;
  state: string;
  isPr: boolean;
  updated_at: string;
}

export interface DashboardLevelMetric {
  file: string;
  id: number;
  city: string;
  bgTheme: string;
  grid: string;
  mechanic: string;
  solvable: boolean;
  minMoves: number;
  peakDock: number;
  dockCapacity: number;
  randomWinRate: number;
  states: number;
  schemaErrors: number;
}

export interface DashboardMetricsFile {
  generatedAt: string;
  totalLevels: number;
  solvableCount: number;
  levels: DashboardLevelMetric[];
}

/**
 * Only permit https: links (or http: on localhost dev) for external href sinks.
 */
export function sanitizeExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '#';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') return parsed.toString();
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

export async function fetchSupabaseOps(accessToken: string, role: OpsRole): Promise<{
  connected: boolean;
  summary: OpsSummary | null;
  logs: HealthLogRow[];
  funnel: LevelFunnelRow[];
  auditLogs: OpsAuditLogRow[];
  opsUsers: OpsUserRoleRow[];
}> {
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled || !accessToken) {
    return { connected: false, summary: null, logs: [], funnel: [], auditLogs: [], opsUsers: [] };
  }
  const headers = { apikey: anonKey, Authorization: `Bearer ${accessToken}` };
  try {
    const reqs: Array<Promise<Response>> = [
      fetch(`${url}/rest/v1/rpc/get_ops_summary`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: '{}',
      }),
      fetch(`${url}/rest/v1/service_health_logs?order=checked_at.desc&limit=80`, { headers }),
      fetch(`${url}/rest/v1/rpc/get_level_funnel_v2`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: '{}',
      }),
    ];
    if (role === 'operator' || role === 'owner') {
      reqs.push(fetch(`${url}/rest/v1/ops_audit_logs?order=created_at.desc&limit=100`, { headers }));
    }
    if (role === 'owner') {
      reqs.push(
        fetch(`${url}/rest/v1/rpc/admin_list_ops_users`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: '{}',
        }),
      );
    }

    const res = await Promise.all(reqs);
    const [sumRes, logRes, funRes, audRes, usrRes] = res;

    const summary = sumRes?.ok ? ((await sumRes.json()) as OpsSummary) : null;
    const logs = logRes?.ok ? ((await logRes.json()) as HealthLogRow[]) : [];
    const funnel = funRes?.ok ? ((await funRes.json()) as LevelFunnelRow[]) : [];
    const auditLogs = audRes?.ok ? ((await audRes.json()) as OpsAuditLogRow[]) : [];
    const opsUsers = usrRes?.ok ? ((await usrRes.json()) as OpsUserRoleRow[]) : [];

    return {
      connected: Boolean(sumRes?.ok || logRes?.ok),
      summary,
      logs,
      funnel,
      auditLogs,
      opsUsers,
    };
  } catch {
    return { connected: false, summary: null, logs: [], funnel: [], auditLogs: [], opsUsers: [] };
  }
}

export async function triggerLiveHealthProbe(accessToken: string): Promise<{
  ok: boolean;
  skipped?: boolean;
  message: string;
}> {
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled || !accessToken) {
    return { ok: false, message: 'Operator authentication required.' };
  }
  try {
    const res = await fetch(`${url}/functions/v1/health-check`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: 'Insufficient role to trigger health probes.' };
    }
    if (!res.ok) {
      return { ok: false, message: `Health probe returned HTTP ${res.status}` };
    }
    const data = (await res.json()) as { ok?: boolean; skipped?: boolean; reason?: string };
    if (data.skipped) {
      return { ok: true, skipped: true, message: data.reason ?? 'Checked recently' };
    }
    return { ok: Boolean(data.ok), message: data.ok ? 'All endpoints healthy' : 'Some services degraded' };
  } catch {
    return { ok: false, message: 'Could not reach health-check Edge Function' };
  }
}

export async function setOpsUserRole(
  accessToken: string,
  email: string,
  role: OpsRole | 'revoke',
): Promise<{ ok: boolean; message: string }> {
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled || !accessToken) return { ok: false, message: 'Owner session required' };
  try {
    const res = await fetch(`${url}/rest/v1/rpc/admin_set_ops_role`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_email: email.trim().toLowerCase(), p_role: role }),
    });
    if (!res.ok) {
      return { ok: false, message: `Role update failed (HTTP ${res.status})` };
    }
    const out = (await res.json()) as { ok?: boolean; reason?: string };
    if (!out.ok) return { ok: false, message: out.reason ?? 'Role update rejected' };
    return { ok: true, message: role === 'revoke' ? 'Role revoked' : `Assigned ${role}` };
  } catch {
    return { ok: false, message: 'Network error updating role' };
  }
}

export async function publishLevelRemote(
  accessToken: string,
  levelFile: string,
  level: Record<string, unknown>,
  minMoves: number,
): Promise<{ ok: boolean; message: string; manifestCount?: number }> {
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled || !accessToken) {
    return { ok: false, message: 'Operator authentication required.' };
  }
  try {
    const res = await fetch(`${url}/functions/v1/publish-level`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ levelFile, level, minMoves }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      details?: string[];
      manifestCount?: number;
    };
    if (!res.ok || !payload.ok) {
      const detail = payload.details?.[0] ? ` (${payload.details[0]})` : '';
      return {
        ok: false,
        message: `${payload.error ?? `Publish failed (HTTP ${res.status})`}${detail}`,
      };
    }
    return {
      ok: true,
      manifestCount: payload.manifestCount,
      message: `${levelFile} published (${payload.manifestCount ?? '?'} remote levels)`,
    };
  } catch {
    return { ok: false, message: 'Could not reach publish-level Edge Function' };
  }
}

export async function fetchGitHubActivity(): Promise<{
  runs: GitHubWorkflowRun[];
  issues: GitHubIssueItem[];
  rateLimited: boolean;
}> {
  try {
    const [runsRes, issuesRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${REPO_SLUG}/actions/runs?per_page=10`),
      fetch(`https://api.github.com/repos/${REPO_SLUG}/issues?state=open&per_page=8`),
    ]);
    const rateLimited = runsRes.status === 403 || issuesRes.status === 403;
    const runsJson = runsRes.ok ? ((await runsRes.json()) as { workflow_runs?: GitHubWorkflowRun[] }) : {};
    const issuesRaw = issuesRes.ok
      ? ((await issuesRes.json()) as Array<{
          number: number;
          title: string;
          html_url: string;
          state: string;
          pull_request?: unknown;
          updated_at: string;
        }>)
      : [];
    return {
      runs: (runsJson.workflow_runs ?? []).map((r) => ({
        ...r,
        html_url: sanitizeExternalUrl(r.html_url),
      })),
      issues: issuesRaw.map((i) => ({
        number: i.number,
        title: i.title,
        html_url: sanitizeExternalUrl(i.html_url),
        state: i.state,
        isPr: Boolean(i.pull_request),
        updated_at: i.updated_at,
      })),
      rateLimited,
    };
  } catch {
    return { runs: [], issues: [], rateLimited: false };
  }
}

export async function fetchLevelMetrics(): Promise<DashboardMetricsFile | null> {
  try {
    const res = await fetch('./dashboard-metrics.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    return (await res.json()) as DashboardMetricsFile;
  } catch {
    return null;
  }
}
