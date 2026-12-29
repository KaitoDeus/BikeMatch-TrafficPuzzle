import { escapeHtml } from '../ui/escape-html.ts';
import { bindAccessPanelEvents, renderAccessPanel } from './access-panel.ts';
import {
  captureOpsOAuthHash,
  fetchMyOpsRole,
  getOpsSupabaseEnv,
  getValidOpsSession,
  signInOpsWithPassword,
  signOutOps,
  startOpsGoogleSignIn,
  type OpsRole,
  type OpsSession,
} from './auth.ts';
import { renderFunnelList, renderLatencyChart, type LevelChartMode } from './charts.ts';
import {
  fetchGitHubActivity,
  fetchLevelMetrics,
  fetchSupabaseOps,
  sanitizeExternalUrl,
  setOpsUserRole,
  triggerLiveHealthProbe,
  type DashboardMetricsFile,
  type GitHubIssueItem,
  type GitHubWorkflowRun,
  type HealthLogRow,
  type LevelFunnelRow,
  type OpsAuditLogRow,
  type OpsSummary,
  type OpsUserRoleRow,
} from './data-sources.ts';
import { t, timeAgo, type Lang } from './i18n.ts';
import { brandMarkSvg, hydrateIcons, icon } from './icons.ts';
import { renderLevelsPanel, type ChapterFilter, type SortKey } from './levels-view.ts';

const SERVICES = [
  { key: 'vercel_web', label: 'Vercel production', host: 'bikematch-trafficpuzzle.vercel.app', url: 'https://bikematch-trafficpuzzle.vercel.app/' },
  { key: 'github_pages', label: 'GitHub Pages mirror', host: 'kaitodeus.github.io', url: 'https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/' },
  { key: 'levels_bucket', label: 'Supabase levels bucket', host: 'storage/v1/public/levels', url: 'https://llzkusczctwnraxnjiej.supabase.co/storage/v1/object/public/levels/manifest.json' },
  { key: 'supabase_api', label: 'Supabase REST API', host: 'llzkusczctwnraxnjiej.supabase.co', url: 'https://llzkusczctwnraxnjiej.supabase.co/rest/v1/' },
] as const;

let lang: Lang = localStorage.getItem('bike_match_lang') === 'vi' ? 'vi' : 'en';
let autoRefresh = true;
let countdown = 60;
let activeSession: OpsSession | null = null;
let activeRole: OpsRole | null = null;
let pollTimer: number | null = null;

const levelView: {
  chartMode: LevelChartMode;
  chapterFilter: ChapterFilter;
  searchTerm: string;
  sortKey: SortKey;
  sortAsc: boolean;
} = { chartMode: 'winRate', chapterFilter: 'all', searchTerm: '', sortKey: 'id', sortAsc: true };

const emptyState = () => ({
  connected: false,
  summary: null as OpsSummary | null,
  logs: [] as HealthLogRow[],
  funnel: [] as LevelFunnelRow[],
  auditLogs: [] as OpsAuditLogRow[],
  opsUsers: [] as OpsUserRoleRow[],
  runs: [] as GitHubWorkflowRun[],
  issues: [] as GitHubIssueItem[],
  rateLimited: false,
  metrics: null as DashboardMetricsFile | null,
});

let state = emptyState();

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

function showToast(msg: string): void {
  const el = $('dash-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  window.setTimeout(() => el.classList.add('hidden'), 2600);
}

function formatCiStatus(st: string): { label: string; cls: string } {
  if (st === 'success') return { label: t(lang, 'statusPassed'), cls: 'is-ok' };
  if (st === 'failure' || st === 'timed_out') return { label: t(lang, 'statusFailed'), cls: 'is-err' };
  if (st === 'cancelled') return { label: t(lang, 'statusCancelled'), cls: 'is-pending' };
  return { label: t(lang, 'statusRunning'), cls: 'is-warn' };
}

function applyLabels(): void {
  document.documentElement.lang = lang;
  const sw = t(lang, 'langSwitch');
  $('auth-brand-sub').textContent = t(lang, 'brandSub');
  $('auth-title').textContent = t(lang, 'authTitle');
  $('auth-subtitle').textContent = t(lang, 'authSubtitle');
  $('auth-email-label').textContent = t(lang, 'authEmail');
  $('auth-password-label').textContent = t(lang, 'authPassword');
  $('btn-auth-submit').textContent = t(lang, 'authSignIn');
  $('btn-auth-google').textContent = t(lang, 'authGoogle');
  $('auth-or').textContent = t(lang, 'authOr');
  $('auth-denied-title').textContent = t(lang, 'authDeniedTitle');
  $('auth-denied-body').textContent = t(lang, 'authDeniedBody');
  $('btn-auth-denied-logout').textContent = t(lang, 'authSignOut');
  $('auth-back-game').textContent = t(lang, 'linkPlay');
  $('btn-auth-lang').textContent = sw;

  $('brand-sub').textContent = t(lang, 'brandSub');
  $('page-title').textContent = t(lang, 'pageTitle');
  $('nav-group-sections').textContent = t(lang, 'navGroupSections');
  $('nav-group-links').textContent = t(lang, 'navGroupLinks');
  $('nav-overview').textContent = t(lang, 'navOverview');
  $('nav-services').textContent = t(lang, 'navServices');
  $('nav-levels').textContent = t(lang, 'navLevels');
  $('nav-workflows').textContent = t(lang, 'navWorkflows');
  $('nav-telemetry').textContent = t(lang, 'navTelemetry');
  $('nav-access').textContent = t(lang, 'navAccess');
  $('label-link-play').textContent = t(lang, 'linkPlay');
  $('label-link-repo').textContent = t(lang, 'linkRepo');
  $('label-link-actions').textContent = t(lang, 'linkActions');
  $('label-auto').textContent = t(lang, autoRefresh ? 'autoOn' : 'autoOff');
  $('btn-auto-toggle').setAttribute('aria-pressed', String(autoRefresh));
  $('label-refresh').textContent = t(lang, 'refresh');
  $('label-probe').textContent = t(lang, 'probe');
  $('btn-sign-out').textContent = t(lang, 'authSignOut');
  $('btn-dash-lang').textContent = sw;
  $('btn-dash-lang').setAttribute('aria-label', t(lang, 'langAria'));
  $('sec-services').textContent = t(lang, 'secServices');
  $('sec-latency').textContent = t(lang, 'secLatency');
  $('sec-levels').textContent = t(lang, 'secLevels');
  $('sec-workflows').textContent = t(lang, 'secWorkflows');
  $('sec-issues').textContent = t(lang, 'secIssues');
  $('sec-telemetry').textContent = t(lang, 'secTelemetry');
  $('sec-access').textContent = t(lang, 'secAccess');
  $('mode-winRate').textContent = t(lang, 'chartModeWinRate');
  $('mode-minMoves').textContent = t(lang, 'chartModeMoves');
  $('mode-states').textContent = t(lang, 'chartModeStates');
  $('chip-all').textContent = t(lang, 'chapterAll');
  $('chip-classic').textContent = t(lang, 'chapterClassic');
  $('chip-mechanics').textContent = t(lang, 'chapterMechanics');
  $('chip-grand').textContent = t(lang, 'chapterGrand');
  $('chip-hard').textContent = t(lang, 'chapterHard');
  const search = $<HTMLInputElement>('level-search');
  search.placeholder = t(lang, 'searchPlaceholder');
  search.setAttribute('aria-label', t(lang, 'searchAria'));
  $('footer-note').textContent = t(lang, 'footerText');
  $('footer-play').textContent = t(lang, 'linkPlay');
}

function showSignIn(errMsg?: string): void {
  stopPolling();
  activeSession = null;
  activeRole = null;
  state = emptyState();
  $('dash-app').classList.add('hidden');
  $('auth-gate').classList.remove('hidden');
  $('auth-signin-view').classList.remove('hidden');
  $('auth-denied-view').classList.add('hidden');
  const errEl = $('auth-error');
  if (errMsg) {
    errEl.textContent = errMsg;
    errEl.classList.remove('hidden');
  } else {
    errEl.classList.add('hidden');
  }
}

function showAccessDenied(email: string): void {
  stopPolling();
  state = emptyState();
  activeRole = null;
  $('dash-app').classList.add('hidden');
  $('auth-gate').classList.remove('hidden');
  $('auth-signin-view').classList.add('hidden');
  $('auth-denied-view').classList.remove('hidden');
  $('auth-denied-email').textContent = email || 'Anonymous session';
}

function showWorkspace(role: OpsRole): void {
  $('auth-gate').classList.add('hidden');
  $('dash-app').classList.remove('hidden');

  const roleBadge = $('ops-role-badge');
  roleBadge.textContent = role;
  roleBadge.className = `status-tag mono ${role === 'owner' ? 'is-warn' : role === 'operator' ? 'is-ok' : 'is-pending'}`;

  // RBAC UI gating (server enforces independently on every endpoint)
  const canProbe = role === 'operator' || role === 'owner';
  $('btn-run-probe').classList.toggle('hidden', !canProbe);
  $('nav-link-access').classList.toggle('hidden', !canProbe);
  $('access').classList.toggle('hidden', !canProbe);
  $('access-role-meta').textContent = role;

  startPolling();
}

function drawLevels(): void {
  renderLevelsPanel(
    state.metrics,
    levelView,
    lang,
    () => {
      levelView.searchTerm = '';
      levelView.chapterFilter = 'all';
      $<HTMLInputElement>('level-search').value = '';
      syncFilterChips();
      drawLevels();
    },
    (next) => {
      if (levelView.sortKey === next) levelView.sortAsc = !levelView.sortAsc;
      else {
        levelView.sortKey = next;
        levelView.sortAsc = next === 'id';
      }
      drawLevels();
    },
  );
}

function renderAll(): void {
  if (!activeRole) return;
  const bySvc = new Map<string, HealthLogRow[]>();
  for (const row of state.logs) {
    const list = bySvc.get(row.service_name) ?? [];
    list.push(row);
    bySvc.set(row.service_name, list);
  }
  let okCount = 0;
  const degraded: Array<{ label: string; key: string; url: string; reason: string }> = [];

  $('services-list').innerHTML = SERVICES.map((svc) => {
    const rows = (bySvc.get(svc.key) ?? []).slice(0, 20);
    const latest = rows[0];
    const ok = latest ? latest.ok : null;
    if (ok === true) okCount += 1;
    if (ok === false && latest) {
      degraded.push({
        label: svc.label,
        key: svc.key,
        url: svc.url,
        reason: latest.status_code ? `HTTP ${latest.status_code}` : (latest.error_message ?? 'ERR'),
      });
    }
    const icoCls = ok === null ? 'is-pending' : ok ? 'is-ok' : 'is-err';
    const tagCls = ok === null ? 'is-pending' : ok ? 'is-ok' : 'is-err';
    const tagText = ok === null ? t(lang, 'svcPending') : ok ? t(lang, 'svcUp') : t(lang, 'svcDown');
    const metric = !latest ? t(lang, 'noData') : latest.ok ? `${latest.latency_ms} ms` : latest.status_code ? `HTTP ${latest.status_code}` : escapeHtml(latest.error_message ?? 'ERR');
    const ticks = Array.from({ length: 20 }, (_, i) => {
      const item = rows[19 - i];
      if (!item) return '<span class="u-tick is-empty"></span>';
      return `<span class="u-tick${item.ok ? '' : ' is-down'}" title="${escapeHtml(`${item.ok ? 'UP' : 'DOWN'} ${item.latency_ms} ms (${timeAgo(item.checked_at, lang)})`)}"></span>`;
    }).join('');
    return `
      <div class="service-row">
        <div class="svc-ident">
          <span class="svc-status-icon ${icoCls}">${icon(ok === null ? 'clock' : ok ? 'checkCircle' : 'xCircle')}</span>
          <div class="svc-meta">
            <span class="svc-name">${escapeHtml(svc.label)}</span>
            <a class="svc-host" href="${escapeHtml(sanitizeExternalUrl(svc.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(svc.host)}</a>
          </div>
        </div>
        <div class="uptime-tape" aria-label="${escapeHtml(svc.label)} history">${ticks}</div>
        <span class="svc-metric mono">${metric}</span>
        <span class="svc-tag-cell"><span class="status-tag ${tagCls}">${escapeHtml(tagText)}</span></span>
      </div>`;
  }).join('');

  $('latency-chart-wrap').innerHTML = renderLatencyChart(state.logs, lang);
  const hasLogs = state.logs.length > 0;
  $('global-status-dot').className = `status-dot ${degraded.length > 0 ? 'is-err' : hasLogs ? 'is-ok' : 'is-pending'}`;
  $('global-status-text').textContent = t(lang, degraded.length > 0 ? 'statusDegraded' : hasLogs ? 'statusHealthy' : 'statusWaiting');
  $('page-subtitle').textContent = hasLogs
    ? `${okCount}/${SERVICES.length} ${t(lang, 'svcUp').toLowerCase()}, ${t(lang, 'lastProbe').toLowerCase()} ${timeAgo(state.summary?.last_check_at ?? null, lang)}`
    : t(lang, 'noProbeYet');
  $('last-probe-label').textContent = state.summary?.last_check_at
    ? `${t(lang, 'lastProbe')} ${timeAgo(state.summary.last_check_at, lang)}`
    : t(lang, 'noProbeYet');

  const banner = $('incident-banner');
  if (degraded.length > 0) {
    const f = degraded[0];
    banner.innerHTML = `
      <div class="incident-lead">
        <span class="incident-icon">${icon('alert')}</span>
        <div>
          <p class="incident-title">${escapeHtml(f.label)} (${escapeHtml(f.reason)}) ${escapeHtml(t(lang, 'incidentTitle'))}</p>
          <p class="incident-desc">${escapeHtml(t(lang, f.key === 'levels_bucket' ? 'incidentLevelsBody' : 'incidentGenericBody'))}</p>
        </div>
      </div>
      <a class="incident-link" href="${escapeHtml(sanitizeExternalUrl(f.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(t(lang, 'incidentViewDocs'))}${icon('external')}</a>`;
    banner.classList.remove('hidden');
  } else banner.classList.add('hidden');

  const latestCi = state.runs[0];
  const ci = latestCi ? formatCiStatus(latestCi.conclusion ?? latestCi.status) : null;
  const schemaErrs = state.metrics ? state.metrics.levels.reduce((acc, l) => acc + l.schemaErrors, 0) : 0;
  $('kpi-strip').innerHTML = `
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiUptime'))}</span><strong class="metric-value mono ${degraded.length > 0 ? 'is-err' : hasLogs ? 'is-ok' : ''}">${state.summary ? `${state.summary.uptime_24h_pct}%` : t(lang, 'noData')}</strong><span class="metric-note">${state.logs.length} ${escapeHtml(t(lang, 'kpiProbesNote'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiLatency'))}</span><strong class="metric-value mono">${state.summary?.avg_latency_ms ? `${state.summary.avg_latency_ms} ms` : t(lang, 'noData')}</strong><span class="metric-note">${escapeHtml(t(lang, 'kpiHealthyChecks'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiLevels'))}</span><strong class="metric-value mono ${state.metrics && state.metrics.solvableCount === state.metrics.totalLevels ? 'is-ok' : ''}">${state.metrics ? `${state.metrics.solvableCount}/${state.metrics.totalLevels}` : t(lang, 'noData')}</strong><span class="metric-note">${schemaErrs} ${escapeHtml(t(lang, 'kpiZeroErrors'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiCi'))}</span><strong class="metric-value ${ci ? ci.cls : ''}">${ci ? escapeHtml(ci.label) : t(lang, 'noData')}</strong><span class="metric-note">${latestCi ? escapeHtml(latestCi.name) : escapeHtml(t(lang, 'kpiNoCi'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiPlayers'))}</span><strong class="metric-value mono">${state.summary ? state.summary.total_players : t(lang, 'noData')}</strong><span class="metric-note">${state.summary ? `${state.summary.active_24h} ${escapeHtml(t(lang, 'kpiActiveToday'))}` : escapeHtml(t(lang, 'kpiNoSupabase'))}</span></div>`;

  drawLevels();

  $('nav-count-workflows').textContent = state.runs.length > 0 ? `${state.runs.length}` : t(lang, 'noData');
  $('gh-meta').textContent = state.rateLimited ? t(lang, 'rateLimited') : `${state.runs.length} runs`;
  $('workflows-list').innerHTML =
    state.runs.length === 0
      ? `<div class="empty-inline">${escapeHtml(t(lang, 'noWorkflows'))}</div>`
      : `<table><thead><tr><th>${escapeHtml(t(lang, 'thWorkflow'))}</th><th>${escapeHtml(t(lang, 'thStatus'))}</th><th>${escapeHtml(t(lang, 'thBranch'))}</th><th class="th-num">${escapeHtml(t(lang, 'thUpdated'))}</th></tr></thead><tbody>${state.runs
          .slice(0, 8)
          .map((r) => {
            const st = formatCiStatus(r.conclusion ?? r.status);
            return `<tr><td><a href="${escapeHtml(sanitizeExternalUrl(r.html_url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.name)}</a></td><td><span class="status-tag ${st.cls}">${escapeHtml(st.label)}</span></td><td class="mono">${escapeHtml(r.head_branch)}</td><td class="td-num mono">${escapeHtml(timeAgo(r.updated_at, lang))}</td></tr>`;
          })
          .join('')}</tbody></table>`;

  $('issues-count-meta').textContent = `${state.issues.length}`;
  $('issues-list').innerHTML =
    state.issues.length === 0
      ? `<div class="empty-block"><p class="empty-title">${escapeHtml(t(lang, 'noIssues'))}</p><p class="empty-hint">${escapeHtml(t(lang, 'noIssuesHint'))}</p></div>`
      : state.issues
          .map(
            (i) => `<div class="issue-row"><div class="issue-main"><span class="issue-ico ${i.isPr ? 'is-pr' : 'is-issue'}">${icon(i.isPr ? 'pr' : 'issue')}</span><div><a class="issue-title" href="${escapeHtml(sanitizeExternalUrl(i.html_url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(i.title)}</a><span class="issue-meta mono">#${i.number}, ${escapeHtml(timeAgo(i.updated_at, lang))}</span></div></div><span class="status-tag ${i.isPr ? 'is-ok' : 'is-warn'}">${i.isPr ? 'PR' : 'Issue'}</span></div>`,
          )
          .join('');

  $('supabase-mode-badge').className = `status-tag ${state.connected ? 'is-ok' : 'is-warn'}`;
  $('supabase-mode-badge').textContent = t(lang, state.connected ? 'supaLive' : 'supaDisconnected');
  $('player-stats-grid').innerHTML = `
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statWins'))}</span><strong class="mono">${state.summary?.total_wins ?? t(lang, 'noData')}</strong></div>
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statClans'))}</span><strong class="mono">${state.summary?.total_clans ?? t(lang, 'noData')}</strong></div>
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statDailyToday'))}</span><strong class="mono">${state.summary?.daily_today_count ?? t(lang, 'noData')}</strong></div>
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statDailyAll'))}</span><strong class="mono">${state.summary?.total_daily_scores ?? t(lang, 'noData')}</strong></div>`;
  $('funnel-chart-wrap').innerHTML = renderFunnelList(state.funnel, lang);

  if (activeRole === 'operator' || activeRole === 'owner') {
    const body = $('access-panel-body');
    const onSetRole = async (email: string, nextRole: OpsRole | 'revoke') => {
      const s = await getValidOpsSession();
      if (!s) {
        showSignIn();
        return;
      }
      const res = await setOpsUserRole(s.access_token, email, nextRole);
      showToast(res.message);
      await refreshAll();
    };
    body.innerHTML = renderAccessPanel({
      role: activeRole,
      users: state.opsUsers,
      auditLogs: state.auditLogs,
      lang,
      onSetRole,
    });
    bindAccessPanelEvents(body, onSetRole);
  }
}

async function refreshAll(): Promise<void> {
  const session = await getValidOpsSession();
  if (!session) {
    showSignIn();
    return;
  }
  const role = await fetchMyOpsRole(session.access_token);
  if (!role || session.is_anonymous) {
    showAccessDenied(session.email);
    return;
  }
  activeSession = session;
  activeRole = role;
  countdown = 60;
  updateCountdownUi();
  const [ops, gh, metrics] = await Promise.all([
    fetchSupabaseOps(session.access_token, role),
    fetchGitHubActivity(),
    fetchLevelMetrics(),
  ]);
  state = { ...ops, ...gh, metrics };
  renderAll();
}

function stopPolling(): void {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

function startPolling(): void {
  stopPolling();
  pollTimer = window.setInterval(() => {
    if (!autoRefresh || !activeSession || !activeRole) return;
    countdown -= 1;
    if (countdown <= 0) void refreshAll();
    updateCountdownUi();
  }, 1000);
}

function updateCountdownUi(): void {
  const fill = $('refresh-progress');
  if (!autoRefresh) {
    $('countdown-label').textContent = t(lang, 'autoOff');
    fill.style.transform = 'scaleX(0)';
    return;
  }
  $('countdown-label').textContent = `${countdown}s`;
  fill.style.transform = `scaleX(${Math.max(0, countdown / 60).toFixed(3)})`;
}

function syncFilterChips(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-chapter]').forEach((btn) => {
    const active = btn.dataset.chapter === levelView.chapterFilter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function bindTooltip(): void {
  const tip = $('dash-tooltip');
  let shownAtY = 0;
  const hide = () => tip.classList.add('hidden');
  const showFor = (el: Element) => {
    const kind = el.getAttribute('data-tip-kind');
    if (kind === 'level') {
      const lvl = state.metrics?.levels.find((l) => l.id === Number(el.getAttribute('data-level-id')));
      if (!lvl) return;
      tip.innerHTML = `<div class="tip-head"><span class="mono">L${lvl.id}</span><span>${escapeHtml(lvl.city)}</span></div><div class="tip-sub">${escapeHtml(lvl.mechanic)}</div><div class="tip-grid"><span>${escapeHtml(t(lang, 'thGrid'))}</span><strong class="mono">${escapeHtml(lvl.grid)}</strong><span>${escapeHtml(t(lang, 'thWinRate'))}</span><strong class="mono">${lvl.randomWinRate}%</strong><span>${escapeHtml(t(lang, 'thMoves'))}</span><strong class="mono">${lvl.minMoves}</strong><span>${escapeHtml(t(lang, 'thDock'))}</span><strong class="mono">${lvl.peakDock}/${lvl.dockCapacity}</strong><span>${escapeHtml(t(lang, 'thStates'))}</span><strong class="mono">${lvl.states}</strong></div>`;
    } else if (kind === 'lat') {
      tip.innerHTML = `<div class="tip-head"><span>${escapeHtml(el.getAttribute('data-svc') ?? '')}</span><span class="mono">${escapeHtml(el.getAttribute('data-ms') ?? '')} ms</span></div><div class="tip-sub mono">${escapeHtml(timeAgo(el.getAttribute('data-at'), lang))}</div>`;
    } else return;
    shownAtY = window.scrollY;
    tip.classList.remove('hidden');
    const r = el.getBoundingClientRect();
    tip.style.left = `${Math.min(window.innerWidth - 220, Math.max(12, r.left + r.width / 2 - 104))}px`;
    tip.style.top = `${r.top > 150 ? r.top - 10 : r.bottom + 10}px`;
    tip.style.transform = r.top > 150 ? 'translateY(-100%)' : 'none';
  };
  document.addEventListener('pointerover', (e) => { const h = (e.target as Element | null)?.closest?.('[data-tip-kind]'); if (h) showFor(h); });
  document.addEventListener('pointerout', (e) => {
    const h = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    const next = (e as PointerEvent).relatedTarget as Node | null;
    if (h && (!next || !h.contains(next))) hide();
  });
  document.addEventListener('focusin', (e) => { const h = (e.target as Element | null)?.closest?.('[data-tip-kind]'); if (h) showFor(h); });
  document.addEventListener('focusout', (e) => {
    const h = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    const next = (e as FocusEvent).relatedTarget as Node | null;
    if (h && (!next || !h.contains(next))) hide();
  });
  window.addEventListener('scroll', () => {
    if (!tip.classList.contains('hidden') && Math.abs(window.scrollY - shownAtY) > 12) hide();
  }, { passive: true });
}

function bindNavHighlight(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-nav]'));
  const activate = (key: string) => links.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === key));
  const syncScroll = () => {
    if (window.scrollY < 80) { activate('overview'); return; }
    let current = 'overview';
    for (const id of ['overview', 'services', 'levels', 'workflows', 'telemetry', 'access']) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden') && el.getBoundingClientRect().top <= 140) current = id;
    }
    activate(current);
  };
  links.forEach((a) => a.addEventListener('click', () => activate(a.dataset.nav ?? 'overview')));
  window.addEventListener('scroll', syncScroll, { passive: true });
  syncScroll();
}

async function bootstrap(): Promise<void> {
  $('brand-mark-slot').innerHTML = brandMarkSvg();
  $('auth-brand-slot').innerHTML = brandMarkSvg();
  hydrateIcons(document);
  applyLabels();
  bindTooltip();
  bindNavHighlight();

  const toggleLang = () => {
    lang = lang === 'en' ? 'vi' : 'en';
    localStorage.setItem('bike_match_lang', lang);
    applyLabels();
    if (!getOpsSupabaseEnv().enabled) {
      $('auth-error').textContent = t(lang, 'authMissingEnv');
    }
    if (activeRole) renderAll();
    updateCountdownUi();
  };
  $('btn-dash-lang').addEventListener('click', toggleLang);
  $('btn-auth-lang').addEventListener('click', toggleLang);

  $('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $<HTMLButtonElement>('btn-auth-submit');
    btn.disabled = true;
    btn.textContent = t(lang, 'authSigningIn');
    const out = await signInOpsWithPassword(
      $<HTMLInputElement>('auth-email').value,
      $<HTMLInputElement>('auth-password').value,
    );
    btn.disabled = false;
    btn.textContent = t(lang, 'authSignIn');
    if (!out.ok) {
      showSignIn(out.error);
      return;
    }
    const role = await fetchMyOpsRole(out.session.access_token);
    if (!role || out.session.is_anonymous) {
      showAccessDenied(out.session.email);
      return;
    }
    activeSession = out.session;
    activeRole = role;
    showWorkspace(role);
    await refreshAll();
  });

  $('btn-auth-google').addEventListener('click', () => startOpsGoogleSignIn());

  const handleSignOut = async () => {
    await signOutOps();
    showSignIn();
  };
  $('btn-sign-out').addEventListener('click', handleSignOut);
  $('btn-auth-denied-logout').addEventListener('click', handleSignOut);

  $('btn-auto-toggle').addEventListener('click', () => { autoRefresh = !autoRefresh; applyLabels(); updateCountdownUi(); });
  $('btn-refresh').addEventListener('click', () => { showToast(t(lang, 'refreshingToast')); void refreshAll(); });
  $('btn-run-probe').addEventListener('click', async () => {
    const s = await getValidOpsSession();
    if (!s) { showSignIn(); return; }
    const btn = $<HTMLButtonElement>('btn-run-probe');
    btn.disabled = true;
    $('label-probe').textContent = t(lang, 'probing');
    const out = await triggerLiveHealthProbe(s.access_token);
    btn.disabled = false;
    $('label-probe').textContent = t(lang, 'probe');
    showToast(out.message);
    await refreshAll();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-chart-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      levelView.chartMode = (btn.dataset.chartMode as LevelChartMode) ?? 'winRate';
      document.querySelectorAll<HTMLButtonElement>('[data-chart-mode]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      drawLevels();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-chapter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      levelView.chapterFilter = (btn.dataset.chapter as ChapterFilter) ?? 'all';
      syncFilterChips();
      drawLevels();
    });
  });

  $('level-search').addEventListener('input', (e) => {
    levelView.searchTerm = (e.target as HTMLInputElement).value;
    drawLevels();
  });

  const env = getOpsSupabaseEnv();
  if (!env.enabled) {
    showSignIn(t(lang, 'authMissingEnv'));
    return;
  }

  await captureOpsOAuthHash();
  const existing = await getValidOpsSession();
  if (!existing) {
    showSignIn();
    return;
  }
  const role = await fetchMyOpsRole(existing.access_token);
  if (!role || existing.is_anonymous) {
    showAccessDenied(existing.email);
    return;
  }
  activeSession = existing;
  activeRole = role;
  showWorkspace(role);
  await refreshAll();
}

void bootstrap();
