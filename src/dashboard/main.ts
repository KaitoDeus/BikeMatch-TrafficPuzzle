import { escapeHtml } from '../ui/escape-html.ts';
import {
  bindAccessPanelEvents,
  renderAccessPanel,
  type AuditFilterState,
} from './access-panel.ts';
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
  publishLevelRemote,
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
import {
  bindLevelEditorEvents,
  createEditorState,
  renderLevelEditor,
} from './level-editor.ts';
import { renderLevelsPanel, type ChapterFilter, type SortKey } from './levels-view.ts';
import {
  SERVICES,
  formatCiStatus,
  renderIssuesList,
  renderServicesLedger,
  renderWorkflowsTable,
} from './services-view.ts';
import { bindDashboardTooltip, bindNavHighlight } from './ui-helpers.ts';
import { sanitizeExternalUrl } from './data-sources.ts';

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

const auditFilter: AuditFilterState = { query: '', filter: 'all' };
const editorState = createEditorState();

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
  $('nav-editor').textContent = t(lang, 'navEditor');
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
  $('sec-editor').textContent = t(lang, 'secEditor');
  $('editor-sub').textContent = t(lang, 'editorSub');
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
  $('dash-version-badge').textContent = `v${__APP_VERSION__} · ${__GIT_SHA__}`;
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
  } else errEl.classList.add('hidden');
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

  const canOperate = role === 'operator' || role === 'owner';
  $('btn-run-probe').classList.toggle('hidden', !canOperate);
  $('nav-link-access').classList.toggle('hidden', !canOperate);
  $('access').classList.toggle('hidden', !canOperate);
  $('nav-link-editor').classList.toggle('hidden', !canOperate);
  $('editor').classList.toggle('hidden', !canOperate);
  $('access-role-meta').textContent = role;
  $('editor-role-meta').textContent = role;
  startPolling();
}

function drawLevels(): void {
  renderLevelsPanel(
    state.metrics,
    state.funnel,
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

function drawEditor(): void {
  if (activeRole !== 'operator' && activeRole !== 'owner') return;
  const host = $('level-editor-body');
  const canPublish = true;
  renderLevelEditor(host, editorState, lang, canPublish);
  bindLevelEditorEvents({
    container: host,
    ed: editorState,
    lang,
    canPublish,
    onRerender: drawEditor,
    onPublish: async (levelFile, level, minMoves) => {
      const s = await getValidOpsSession();
      if (!s) { showSignIn(); return; }
      const out = await publishLevelRemote(s.access_token, levelFile, level as unknown as Record<string, unknown>, minMoves);
      showToast(out.message);
      if (out.ok) await refreshAll();
    },
  });
}

function renderAll(): void {
  if (!activeRole) return;
  const svc = renderServicesLedger(state.logs, lang);
  $('services-list').innerHTML = svc.html;
  $('latency-chart-wrap').innerHTML = renderLatencyChart(state.logs, lang);

  const hasLogs = state.logs.length > 0;
  $('global-status-dot').className = `status-dot ${svc.degraded.length > 0 ? 'is-err' : hasLogs ? 'is-ok' : 'is-pending'}`;
  $('global-status-text').textContent = t(lang, svc.degraded.length > 0 ? 'statusDegraded' : hasLogs ? 'statusHealthy' : 'statusWaiting');
  $('page-subtitle').textContent = hasLogs
    ? `${svc.okCount}/${SERVICES.length} ${t(lang, 'svcUp').toLowerCase()}, ${t(lang, 'lastProbe').toLowerCase()} ${timeAgo(state.summary?.last_check_at ?? null, lang)}`
    : t(lang, 'noProbeYet');
  $('last-probe-label').textContent = state.summary?.last_check_at
    ? `${t(lang, 'lastProbe')} ${timeAgo(state.summary.last_check_at, lang)}`
    : t(lang, 'noProbeYet');

  const banner = $('incident-banner');
  if (svc.degraded.length > 0) {
    const f = svc.degraded[0];
    banner.innerHTML = `<div class="incident-lead"><span class="incident-icon">${icon('alert')}</span><div><p class="incident-title">${escapeHtml(f.label)} (${escapeHtml(f.reason)}) ${escapeHtml(t(lang, 'incidentTitle'))}</p><p class="incident-desc">${escapeHtml(t(lang, f.key === 'levels_bucket' ? 'incidentLevelsBody' : 'incidentGenericBody'))}</p></div></div><a class="incident-link" href="${escapeHtml(sanitizeExternalUrl(f.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(t(lang, 'incidentViewDocs'))}${icon('external')}</a>`;
    banner.classList.remove('hidden');
  } else banner.classList.add('hidden');

  const latestCi = state.runs[0];
  const ci = latestCi ? formatCiStatus(latestCi.conclusion ?? latestCi.status, lang) : null;
  const schemaErrs = state.metrics ? state.metrics.levels.reduce((acc, l) => acc + l.schemaErrors, 0) : 0;
  $('kpi-strip').innerHTML = `
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiUptime'))}</span><strong class="metric-value mono ${svc.degraded.length > 0 ? 'is-err' : hasLogs ? 'is-ok' : ''}">${state.summary ? `${state.summary.uptime_24h_pct}%` : t(lang, 'noData')}</strong><span class="metric-note">${state.logs.length} ${escapeHtml(t(lang, 'kpiProbesNote'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiLatency'))}</span><strong class="metric-value mono">${state.summary?.avg_latency_ms ? `${state.summary.avg_latency_ms} ms` : t(lang, 'noData')}</strong><span class="metric-note">${escapeHtml(t(lang, 'kpiHealthyChecks'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiLevels'))}</span><strong class="metric-value mono ${state.metrics && state.metrics.solvableCount === state.metrics.totalLevels ? 'is-ok' : ''}">${state.metrics ? `${state.metrics.solvableCount}/${state.metrics.totalLevels}` : t(lang, 'noData')}</strong><span class="metric-note">${schemaErrs} ${escapeHtml(t(lang, 'kpiZeroErrors'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiCi'))}</span><strong class="metric-value ${ci ? ci.cls : ''}">${ci ? escapeHtml(ci.label) : t(lang, 'noData')}</strong><span class="metric-note">${latestCi ? escapeHtml(latestCi.name) : escapeHtml(t(lang, 'kpiNoCi'))}</span></div>
    <div class="metric-cell"><span class="metric-label">${escapeHtml(t(lang, 'kpiPlayers'))}</span><strong class="metric-value mono">${state.summary ? state.summary.total_players : t(lang, 'noData')}</strong><span class="metric-note">${state.summary ? `${state.summary.active_24h} ${escapeHtml(t(lang, 'kpiActiveToday'))}` : escapeHtml(t(lang, 'kpiNoSupabase'))}</span></div>`;

  drawLevels();
  drawEditor();

  $('nav-count-workflows').textContent = state.runs.length > 0 ? `${state.runs.length}` : t(lang, 'noData');
  $('gh-meta').textContent = state.rateLimited ? t(lang, 'rateLimited') : `${state.runs.length} runs`;
  $('workflows-list').innerHTML = renderWorkflowsTable(state.runs, lang);
  $('issues-count-meta').textContent = `${state.issues.length}`;
  $('issues-list').innerHTML = renderIssuesList(state.issues, lang);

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
      if (!s) { showSignIn(); return; }
      const res = await setOpsUserRole(s.access_token, email, nextRole);
      showToast(res.message);
      await refreshAll();
    };
    body.innerHTML = renderAccessPanel({ role: activeRole, users: state.opsUsers, auditLogs: state.auditLogs, auditFilter, lang });
    bindAccessPanelEvents({
      container: body,
      auditLogs: state.auditLogs,
      auditFilter,
      lang,
      onSetRole,
      onFilterChange: () => {},
    });
  }
}

async function refreshAll(): Promise<void> {
  const session = await getValidOpsSession();
  if (!session) { showSignIn(); return; }
  const role = await fetchMyOpsRole(session.access_token);
  if (!role || session.is_anonymous) { showAccessDenied(session.email); return; }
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
  if (pollTimer !== null) { window.clearInterval(pollTimer); pollTimer = null; }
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
  if (!autoRefresh) { $('countdown-label').textContent = t(lang, 'autoOff'); fill.style.transform = 'scaleX(0)'; return; }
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

async function bootstrap(): Promise<void> {
  $('brand-mark-slot').innerHTML = brandMarkSvg();
  $('auth-brand-slot').innerHTML = brandMarkSvg();
  hydrateIcons(document);
  applyLabels();
  bindDashboardTooltip(() => state.metrics, () => lang);
  bindNavHighlight();

  const toggleLang = () => {
    lang = lang === 'en' ? 'vi' : 'en';
    localStorage.setItem('bike_match_lang', lang);
    $('dash-toast').classList.add('hidden');
    applyLabels();
    if (!getOpsSupabaseEnv().enabled) $('auth-error').textContent = t(lang, 'authMissingEnv');
    if (activeRole) renderAll();
    updateCountdownUi();
  };
  $('btn-dash-lang').addEventListener('click', toggleLang);
  $('btn-auth-lang').addEventListener('click', toggleLang);

  $('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!getOpsSupabaseEnv().enabled) return;
    const btn = $<HTMLButtonElement>('btn-auth-submit');
    btn.disabled = true;
    btn.textContent = t(lang, 'authSigningIn');
    const out = await signInOpsWithPassword($<HTMLInputElement>('auth-email').value, $<HTMLInputElement>('auth-password').value);
    btn.disabled = false;
    btn.textContent = t(lang, 'authSignIn');
    if (!out.ok) { showSignIn(out.error); return; }
    const role = await fetchMyOpsRole(out.session.access_token);
    if (!role || out.session.is_anonymous) { showAccessDenied(out.session.email); return; }
    activeSession = out.session;
    activeRole = role;
    showWorkspace(role);
    await refreshAll();
  });

  $('btn-auth-google').addEventListener('click', () => {
    if (!getOpsSupabaseEnv().enabled) return;
    startOpsGoogleSignIn();
  });
  const handleSignOut = async () => { await signOutOps(); showSignIn(); };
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

  document.querySelectorAll<HTMLButtonElement>('[data-chart-mode]').forEach((btn) =>
    btn.addEventListener('click', () => {
      levelView.chartMode = (btn.dataset.chartMode as LevelChartMode) ?? 'winRate';
      document.querySelectorAll<HTMLButtonElement>('[data-chart-mode]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      drawLevels();
    }),
  );

  document.querySelectorAll<HTMLButtonElement>('[data-chapter]').forEach((btn) =>
    btn.addEventListener('click', () => {
      levelView.chapterFilter = (btn.dataset.chapter as ChapterFilter) ?? 'all';
      syncFilterChips();
      drawLevels();
    }),
  );

  $('level-search').addEventListener('input', (e) => {
    levelView.searchTerm = (e.target as HTMLInputElement).value;
    drawLevels();
  });

  if (!getOpsSupabaseEnv().enabled) {
    showSignIn(t(lang, 'authMissingEnv'));
    $<HTMLButtonElement>('btn-auth-submit').disabled = true;
    $<HTMLButtonElement>('btn-auth-google').disabled = true;
    return;
  }
  await captureOpsOAuthHash();
  const existing = await getValidOpsSession();
  if (!existing) { showSignIn(); return; }
  const role = await fetchMyOpsRole(existing.access_token);
  if (!role || existing.is_anonymous) { showAccessDenied(existing.email); return; }
  activeSession = existing;
  activeRole = role;
  showWorkspace(role);
  await refreshAll();
}

void bootstrap();
