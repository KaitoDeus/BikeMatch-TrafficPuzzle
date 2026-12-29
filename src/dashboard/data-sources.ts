export const REPO_SLUG = 'KaitoDeus/BikeMatch-TrafficPuzzle';
export const DEFAULT_SUPABASE_URL = 'https://llzkusczctwnraxnjiej.supabase.co';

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
  avg_moves: number;
  first_try_clears: number;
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

function getSupabaseEnv(): { url: string; anonKey: string } {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return {
    url: (env.VITE_SUPABASE_URL ?? DEFAULT_SUPABASE_URL).trim().replace(/\/$/, ''),
    anonKey: (env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  };
}

export async function fetchSupabaseOps(): Promise<{
  connected: boolean;
  summary: OpsSummary | null;
  logs: HealthLogRow[];
  funnel: LevelFunnelRow[];
}> {
  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) {
    return { connected: false, summary: null, logs: [], funnel: [] };
  }
  const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
  try {
    const [sumRes, logRes, funRes] = await Promise.all([
      fetch(`${url}/rest/v1/rpc/get_ops_summary`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: '{}',
      }),
      fetch(`${url}/rest/v1/service_health_logs?order=checked_at.desc&limit=80`, { headers }),
      fetch(`${url}/rest/v1/rpc/get_level_funnel`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: '{}',
      }),
    ]);

    const summary = sumRes.ok ? ((await sumRes.json()) as OpsSummary) : null;
    const logs = logRes.ok ? ((await logRes.json()) as HealthLogRow[]) : [];
    const funnel = funRes.ok ? ((await funRes.json()) as LevelFunnelRow[]) : [];
    return { connected: sumRes.ok || logRes.ok, summary, logs, funnel };
  } catch {
    return { connected: false, summary: null, logs: [], funnel: [] };
  }
}

export async function triggerLiveHealthProbe(): Promise<{
  ok: boolean;
  skipped?: boolean;
  message: string;
}> {
  const { url } = getSupabaseEnv();
  try {
    const res = await fetch(`${url}/functions/v1/health-check`, { method: 'POST' });
    if (!res.ok) {
      return { ok: false, message: `Health probe returned HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      skipped?: boolean;
      reason?: string;
    };
    if (data.skipped) {
      return { ok: true, skipped: true, message: data.reason ?? 'Checked recently' };
    }
    return { ok: Boolean(data.ok), message: data.ok ? 'All probes UP!' : 'Some services degraded.' };
  } catch {
    return { ok: false, message: 'Could not reach health-check Edge Function.' };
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
      runs: runsJson.workflow_runs ?? [],
      issues: issuesRaw.map((i) => ({
        number: i.number,
        title: i.title,
        html_url: i.html_url,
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
