import { escapeHtml } from '../ui/escape-html.ts';
import { renderFunnelChart, renderLatencySparkline, renderLevelsBarChart } from './charts.ts';
import {
  fetchGitHubActivity,
  fetchLevelMetrics,
  fetchSupabaseOps,
  triggerLiveHealthProbe,
  type HealthLogRow,
} from './data-sources.ts';

type Lang = 'en' | 'vi';

const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    subtitle: 'Live health, CI/CD workflows, 25-level solver metrics & Supabase analytics',
    play: 'Play Game',
    autoOn: 'Auto 60s: ON',
    autoOff: 'Auto 60s: OFF',
    probe: 'Run Live Probe',
    refresh: 'Refresh',
    secServices: '24/7 Live Services & Uptime',
    secAnalytics: 'Live Player Telemetry (Supabase)',
    secWorkflows: 'CI/CD & Automation Workflows',
    secIssues: 'Open Issues & Pull Requests',
    secLevels: '25-Level Solver Health & Difficulty Curve',
    noIssues: 'Zero open issues or PRs. Everything looks healthy!',
  },
  vi: {
    subtitle: 'Theo dõi uptime 24/7, CI/CD, 25 màn chơi SOLVABLE & dữ liệu người chơi Supabase',
    play: 'Vào chơi',
    autoOn: 'Tự làm mới 60s: BẬT',
    autoOff: 'Tự làm mới 60s: TẮT',
    probe: 'Kiểm tra ngay',
    refresh: 'Tải lại',
    secServices: 'Dịch vụ Live 24/7 & Uptime',
    secAnalytics: 'Số liệu Người chơi (Supabase)',
    secWorkflows: 'Luồng CI/CD & Tự động hóa',
    secIssues: 'Issue & Pull Request đang mở',
    secLevels: 'Tình trạng 25 màn chơi & Đường cong độ khó',
    noIssues: 'Không có Issue hay PR đang mở. Hệ thống hoạt động ổn định!',
  },
};

const KNOWN_SERVICES: Array<{ key: string; label: string; url: string }> = [
  { key: 'vercel_web', label: 'Vercel Production', url: 'https://bikematch-trafficpuzzle.vercel.app/' },
  { key: 'github_pages', label: 'GitHub Pages Mirror', url: 'https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/' },
  { key: 'levels_bucket', label: 'Supabase Levels Bucket', url: 'https://llzkusczctwnraxnjiej.supabase.co/storage/v1/object/public/levels/manifest.json' },
  { key: 'supabase_api', label: 'Supabase REST API', url: 'https://llzkusczctwnraxnjiej.supabase.co/rest/v1/' },
];

let lang: Lang = localStorage.getItem('bike_match_lang') === 'vi' ? 'vi' : 'en';
let autoRefresh = true;
let countdown = 60;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

function s(key: string): string {
  return STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
}

function showToast(msg: string): void {
  const el = $('dash-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  window.setTimeout(() => el.classList.add('hidden'), 2600);
}

function timeAgo(iso: string | null): string {
  if (!iso) return '—';
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function applyLang(): void {
  document.documentElement.lang = lang;
  $('dash-subtitle').textContent = s('subtitle');
  $('btn-open-game').textContent = s('play');
  $('btn-auto-toggle').textContent = s(autoRefresh ? 'autoOn' : 'autoOff');
  $('btn-auto-toggle').setAttribute('aria-pressed', String(autoRefresh));
  $('btn-run-probe').textContent = s('probe');
  $('btn-refresh').textContent = s('refresh');
  $('sec-services').textContent = s('secServices');
  $('sec-analytics').textContent = s('secAnalytics');
  $('sec-workflows').textContent = s('secWorkflows');
  $('sec-issues').textContent = s('secIssues');
  $('sec-levels').textContent = s('secLevels');
  $('btn-dash-lang').textContent = lang === 'en' ? 'VI' : 'EN';
}

function renderServices(logs: HealthLogRow[]): { allOk: boolean; hasLogs: boolean } {
  const byService = new Map<string, HealthLogRow[]>();
  for (const row of logs) {
    const arr = byService.get(row.service_name) ?? [];
    arr.push(row);
    byService.set(row.service_name, arr);
  }
  let allOk = true;
  const html = KNOWN_SERVICES.map((svc) => {
    const rows = (byService.get(svc.key) ?? []).slice(0, 20);
    const latest = rows[0];
    const ok = latest ? latest.ok : true;
    if (latest && !latest.ok) allOk = false;
    const badgeCls = !latest ? 'is-neutral' : ok ? 'is-ok' : 'is-err';
    const badgeTxt = !latest
      ? 'No probe yet'
      : ok
        ? `UP · ${latest.latency_ms}ms`
        : `DOWN · ${escapeHtml(latest.error_message ?? latest.status_code ?? 'ERR')}`;
    const bars = Array.from({ length: 20 }, (_, idx) => {
      const item = rows[19 - idx];
      if (!item) return `<span class="uptime-bar is-empty"></span>`;
      const cls = item.ok ? '' : ' is-down';
      return `<span class="uptime-bar${cls}" title="${escapeHtml(item.checked_at)} · ${item.latency_ms}ms"></span>`;
    }).join('');

    return `
      <div class="service-row">
        <div class="service-row-top">
          <div>
            <div class="service-name">${escapeHtml(svc.label)}</div>
            <div class="service-url">${escapeHtml(svc.url)}</div>
          </div>
          <span class="dash-badge ${badgeCls}">${badgeTxt}</span>
        </div>
        <div class="uptime-bars">${bars}</div>
      </div>
    `;
  }).join('');

  $('services-list').innerHTML = html;
  $('latency-chart-wrap').innerHTML = renderLatencySparkline(logs);
  return { allOk, hasLogs: logs.length > 0 };
}

async function refreshAll(): Promise<void> {
  countdown = 60;
  const [ops, gh, metrics] = await Promise.all([
    fetchSupabaseOps(),
    fetchGitHubActivity(),
    fetchLevelMetrics(),
  ]);

  const { allOk, hasLogs } = renderServices(ops.logs);
  const dot = $('global-status-dot');
  dot.classList.toggle('is-down', hasLogs && !allOk);
  dot.classList.toggle('is-warn', !ops.connected);

  $('last-probe-label').textContent = ops.summary?.last_check_at
    ? `Last probe ${timeAgo(ops.summary.last_check_at)}`
    : 'Press Run Live Probe';

  const supaBadge = $('supabase-mode-badge');
  supaBadge.className = `dash-badge ${ops.connected ? 'is-ok' : 'is-warn'}`;
  supaBadge.textContent = ops.connected ? 'Supabase Live' : 'Set VITE_SUPABASE_*';

  const uptimePct = ops.summary ? `${ops.summary.uptime_24h_pct}%` : '—';
  const avgLat = ops.summary?.avg_latency_ms ? `${ops.summary.avg_latency_ms}ms` : '—';
  const latestCi = gh.runs[0];
  const ciOk = latestCi?.conclusion === 'success';

  $('kpi-strip').innerHTML = `
    <div class="kpi-card">
      <span class="kpi-label">24h Uptime</span>
      <strong class="kpi-value ${allOk ? 'is-ok' : 'is-err'}">${escapeHtml(uptimePct)}</strong>
      <span class="kpi-note">${ops.logs.length} stored probes</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Avg Latency</span>
      <strong class="kpi-value">${escapeHtml(avgLat)}</strong>
      <span class="kpi-note">Across healthy checks</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Levels SOLVABLE</span>
      <strong class="kpi-value is-ok">${metrics ? `${metrics.solvableCount}/${metrics.totalLevels}` : '—'}</strong>
      <span class="kpi-note">Solver verified JSON</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Latest CI Run</span>
      <strong class="kpi-value ${!latestCi ? '' : ciOk ? 'is-ok' : 'is-warn'}">${latestCi ? escapeHtml(latestCi.conclusion ?? latestCi.status) : '—'}</strong>
      <span class="kpi-note">${latestCi ? escapeHtml(latestCi.name) : 'GitHub Actions'}</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Players (Active 24h)</span>
      <strong class="kpi-value">${ops.summary ? `${ops.summary.total_players}` : '—'}</strong>
      <span class="kpi-note">${ops.summary ? `${ops.summary.active_24h} active today` : 'Supabase RPC'}</span>
    </div>
  `;

  $('player-stats-grid').innerHTML = `
    <div class="mini-kpi"><span>Total Wins</span><strong>${ops.summary?.total_wins ?? '—'}</strong></div>
    <div class="mini-kpi"><span>Active Clans</span><strong>${ops.summary?.total_clans ?? '—'}</strong></div>
    <div class="mini-kpi"><span>Daily Runs (Today)</span><strong>${ops.summary?.daily_today_count ?? '—'}</strong></div>
    <div class="mini-kpi"><span>Daily Scores (All)</span><strong>${ops.summary?.total_daily_scores ?? '—'}</strong></div>
  `;
  $('funnel-chart-wrap').innerHTML = renderFunnelChart(ops.funnel);

  $('gh-meta').textContent = gh.rateLimited ? 'GitHub API rate limit reached' : `${gh.runs.length} recent runs`;
  $('workflows-list').innerHTML =
    gh.runs.length === 0
      ? `<div class="empty-state">No workflow runs fetched.</div>`
      : `<table>
          <thead><tr><th>Workflow</th><th>Status</th><th>Branch</th><th>Updated</th></tr></thead>
          <tbody>
            ${gh.runs
              .map((r) => {
                const st = r.conclusion ?? r.status;
                const bCls = st === 'success' ? 'is-ok' : st === 'failure' ? 'is-err' : 'is-warn';
                return `<tr>
                  <td><a href="${escapeHtml(r.html_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.name)}</a></td>
                  <td><span class="dash-badge ${bCls}">${escapeHtml(st)}</span></td>
                  <td>${escapeHtml(r.head_branch)}</td>
                  <td class="tabular">${timeAgo(r.updated_at)}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>`;

  $('issues-list').innerHTML =
    gh.issues.length === 0
      ? `<div class="empty-state">${escapeHtml(s('noIssues'))}</div>`
      : gh.issues
          .map(
            (i) => `
        <div class="issue-item">
          <a href="${escapeHtml(i.html_url)}" target="_blank" rel="noopener noreferrer">#${i.number} · ${escapeHtml(i.title)}</a>
          <span class="dash-badge ${i.isPr ? 'is-neutral' : 'is-warn'}">${i.isPr ? 'PR' : 'Issue'}</span>
        </div>`
          )
          .join('');

  if (metrics) {
    $('levels-meta').textContent = `${metrics.solvableCount}/${metrics.totalLevels} SOLVABLE · updated ${timeAgo(metrics.generatedAt)}`;
    $('levels-chart-wrap').innerHTML = renderLevelsBarChart(metrics.levels);
    $('levels-table-wrap').innerHTML = `
      <table>
        <thead><tr><th>Level</th><th>City</th><th>Grid</th><th>Mechanic</th><th>Status</th><th>minMoves</th><th>Win Rate</th><th>States</th></tr></thead>
        <tbody>
          ${metrics.levels
            .map(
              (l) => `<tr>
                <td class="tabular">L${l.id}</td>
                <td>${escapeHtml(l.city)}</td>
                <td class="tabular">${escapeHtml(l.grid)}</td>
                <td>${escapeHtml(l.mechanic)}</td>
                <td><span class="dash-badge ${l.solvable ? 'is-ok' : 'is-err'}">${l.solvable ? 'SOLVABLE' : 'FAIL'}</span></td>
                <td class="tabular">${l.minMoves}</td>
                <td class="tabular">${l.randomWinRate}%</td>
                <td class="tabular">${l.states}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  }
}

$('btn-dash-lang').addEventListener('click', () => {
  lang = lang === 'en' ? 'vi' : 'en';
  localStorage.setItem('bike_match_lang', lang);
  applyLang();
});

$('btn-auto-toggle').addEventListener('click', () => {
  autoRefresh = !autoRefresh;
  applyLang();
});

$('btn-refresh').addEventListener('click', () => {
  showToast('Refreshing live feeds…');
  void refreshAll();
});

$('btn-run-probe').addEventListener('click', async () => {
  const btn = $<HTMLButtonElement>('btn-run-probe');
  btn.disabled = true;
  const out = await triggerLiveHealthProbe();
  btn.disabled = false;
  showToast(out.message);
  await refreshAll();
});

applyLang();
void refreshAll();

window.setInterval(() => {
  if (!autoRefresh) {
    $('countdown-label').textContent = 'Auto refresh paused';
    return;
  }
  countdown -= 1;
  if (countdown <= 0) {
    void refreshAll();
  }
  $('countdown-label').textContent = `Next refresh: ${countdown}s`;
}, 1000);
