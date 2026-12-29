import { escapeHtml } from '../ui/escape-html.ts';
import {
  renderFunnelList,
  renderLatencyChart,
  type LevelChartMode,
} from './charts.ts';
import {
  fetchGitHubActivity,
  fetchLevelMetrics,
  fetchSupabaseOps,
  triggerLiveHealthProbe,
  type DashboardMetricsFile,
  type GitHubIssueItem,
  type GitHubWorkflowRun,
  type HealthLogRow,
  type LevelFunnelRow,
  type OpsSummary,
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
const levelView: {
  chartMode: LevelChartMode;
  chapterFilter: ChapterFilter;
  searchTerm: string;
  sortKey: SortKey;
  sortAsc: boolean;
} = {
  chartMode: 'winRate',
  chapterFilter: 'all',
  searchTerm: '',
  sortKey: 'id',
  sortAsc: true,
};

let state: {
  connected: boolean;
  summary: OpsSummary | null;
  logs: HealthLogRow[];
  funnel: LevelFunnelRow[];
  runs: GitHubWorkflowRun[];
  issues: GitHubIssueItem[];
  rateLimited: boolean;
  metrics: DashboardMetricsFile | null;
} = {
  connected: false,
  summary: null,
  logs: [],
  funnel: [],
  runs: [],
  issues: [],
  rateLimited: false,
  metrics: null,
};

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
  $('brand-sub').textContent = t(lang, 'brandSub');
  $('page-title').textContent = t(lang, 'pageTitle');
  $('nav-group-sections').textContent = t(lang, 'navGroupSections');
  $('nav-group-links').textContent = t(lang, 'navGroupLinks');
  $('nav-overview').textContent = t(lang, 'navOverview');
  $('nav-services').textContent = t(lang, 'navServices');
  $('nav-levels').textContent = t(lang, 'navLevels');
  $('nav-workflows').textContent = t(lang, 'navWorkflows');
  $('nav-telemetry').textContent = t(lang, 'navTelemetry');
  $('label-link-play').textContent = t(lang, 'linkPlay');
  $('label-link-repo').textContent = t(lang, 'linkRepo');
  $('label-link-actions').textContent = t(lang, 'linkActions');
  $('label-auto').textContent = t(lang, autoRefresh ? 'autoOn' : 'autoOff');
  $('btn-auto-toggle').setAttribute('aria-pressed', String(autoRefresh));
  $('label-refresh').textContent = t(lang, 'refresh');
  $('label-probe').textContent = t(lang, 'probe');
  $('btn-dash-lang').textContent = t(lang, 'langSwitch');
  $('btn-dash-lang').setAttribute('aria-label', t(lang, 'langAria'));
  $('sec-services').textContent = t(lang, 'secServices');
  $('sec-latency').textContent = t(lang, 'secLatency');
  $('sec-levels').textContent = t(lang, 'secLevels');
  $('sec-workflows').textContent = t(lang, 'secWorkflows');
  $('sec-issues').textContent = t(lang, 'secIssues');
  $('sec-telemetry').textContent = t(lang, 'secTelemetry');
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

function renderServicesSection(): { okCount: number; degraded: Array<{ label: string; key: string; url: string; reason: string }> } {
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
      const code = latest.status_code ? `HTTP ${latest.status_code}` : (latest.error_message ?? 'ERR');
      degraded.push({ label: svc.label, key: svc.key, url: svc.url, reason: code });
    }

    const icoCls = ok === null ? 'is-pending' : ok ? 'is-ok' : 'is-err';
    const icoName = ok === null ? 'clock' : ok ? 'checkCircle' : 'xCircle';
    const tagCls = ok === null ? 'is-pending' : ok ? 'is-ok' : 'is-err';
    const tagText = ok === null ? t(lang, 'svcPending') : ok ? t(lang, 'svcUp') : t(lang, 'svcDown');
    const metric =
      !latest
        ? t(lang, 'noData')
        : latest.ok
          ? `${latest.latency_ms} ms`
          : latest.status_code
            ? `HTTP ${latest.status_code}`
            : escapeHtml(latest.error_message ?? 'ERR');

    const ticks = Array.from({ length: 20 }, (_, i) => {
      const item = rows[19 - i];
      if (!item) return '<span class="u-tick is-empty"></span>';
      const title = escapeHtml(`${item.ok ? 'UP' : 'DOWN'} ${item.latency_ms} ms (${timeAgo(item.checked_at, lang)})`);
      return `<span class="u-tick${item.ok ? '' : ' is-down'}" title="${title}"></span>`;
    }).join('');

    return `
      <div class="service-row">
        <div class="svc-ident">
          <span class="svc-status-icon ${icoCls}">${icon(icoName)}</span>
          <div class="svc-meta">
            <span class="svc-name">${escapeHtml(svc.label)}</span>
            <a class="svc-host" href="${escapeHtml(svc.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(svc.host)}</a>
          </div>
        </div>
        <div class="uptime-tape" aria-label="${escapeHtml(svc.label)} history">${ticks}</div>
        <span class="svc-metric mono">${metric}</span>
        <span class="svc-tag-cell"><span class="status-tag ${tagCls}">${escapeHtml(tagText)}</span></span>
      </div>
    `;
  }).join('');

  $('latency-chart-wrap').innerHTML = renderLatencyChart(state.logs, lang);
  return { okCount, degraded };
}

function renderAll(): void {
  const { okCount, degraded } = renderServicesSection();
  const hasLogs = state.logs.length > 0;
  const dot = $('global-status-dot');
  const statusText = $('global-status-text');

  if (!state.connected && !hasLogs) {
    dot.className = 'status-dot is-warn';
    statusText.textContent = t(lang, 'statusOffline');
  } else if (degraded.length > 0) {
    dot.className = 'status-dot is-err';
    statusText.textContent = t(lang, 'statusDegraded');
  } else if (hasLogs) {
    dot.className = 'status-dot is-ok';
    statusText.textContent = t(lang, 'statusHealthy');
  } else {
    dot.className = 'status-dot is-pending';
    statusText.textContent = t(lang, 'statusWaiting');
  }

  $('page-subtitle').textContent = hasLogs
    ? `${okCount}/${SERVICES.length} ${t(lang, 'svcUp').toLowerCase()}, ${t(lang, 'lastProbe').toLowerCase()} ${timeAgo(state.summary?.last_check_at ?? null, lang)}`
    : t(lang, 'noProbeYet');

  $('last-probe-label').textContent = state.summary?.last_check_at
    ? `${t(lang, 'lastProbe')} ${timeAgo(state.summary.last_check_at, lang)}`
    : t(lang, 'noProbeYet');

  const banner = $('incident-banner');
  if (degraded.length > 0) {
    const first = degraded[0];
    const bodyKey = first.key === 'levels_bucket' ? 'incidentLevelsBody' : 'incidentGenericBody';
    banner.innerHTML = `
      <div class="incident-lead">
        <span class="incident-icon">${icon('alert')}</span>
        <div>
          <p class="incident-title">${escapeHtml(first.label)} (${escapeHtml(first.reason)}) ${escapeHtml(t(lang, 'incidentTitle'))}</p>
          <p class="incident-desc">${escapeHtml(t(lang, bodyKey))}</p>
        </div>
      </div>
      <a class="incident-link" href="${escapeHtml(first.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t(lang, 'incidentViewDocs'))}${icon('external')}</a>
    `;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  const uptimePct = state.summary ? `${state.summary.uptime_24h_pct}%` : t(lang, 'noData');
  const avgLat = state.summary?.avg_latency_ms ? `${state.summary.avg_latency_ms} ms` : t(lang, 'noData');
  const latestCi = state.runs[0];
  const ciFormatted = latestCi ? formatCiStatus(latestCi.conclusion ?? latestCi.status) : null;
  const schemaErrs = state.metrics ? state.metrics.levels.reduce((acc, l) => acc + l.schemaErrors, 0) : 0;

  $('kpi-strip').innerHTML = `
    <div class="metric-cell">
      <span class="metric-label">${escapeHtml(t(lang, 'kpiUptime'))}</span>
      <strong class="metric-value mono ${degraded.length > 0 ? 'is-err' : hasLogs ? 'is-ok' : ''}">${escapeHtml(uptimePct)}</strong>
      <span class="metric-note">${state.logs.length} ${escapeHtml(t(lang, 'kpiProbesNote'))}</span>
    </div>
    <div class="metric-cell">
      <span class="metric-label">${escapeHtml(t(lang, 'kpiLatency'))}</span>
      <strong class="metric-value mono">${escapeHtml(avgLat)}</strong>
      <span class="metric-note">${escapeHtml(t(lang, 'kpiHealthyChecks'))}</span>
    </div>
    <div class="metric-cell">
      <span class="metric-label">${escapeHtml(t(lang, 'kpiLevels'))}</span>
      <strong class="metric-value mono ${state.metrics && state.metrics.solvableCount === state.metrics.totalLevels ? 'is-ok' : ''}">${state.metrics ? `${state.metrics.solvableCount}/${state.metrics.totalLevels}` : t(lang, 'noData')}</strong>
      <span class="metric-note">${schemaErrs} ${escapeHtml(t(lang, 'kpiZeroErrors'))}</span>
    </div>
    <div class="metric-cell">
      <span class="metric-label">${escapeHtml(t(lang, 'kpiCi'))}</span>
      <strong class="metric-value ${ciFormatted ? ciFormatted.cls : ''}">${ciFormatted ? escapeHtml(ciFormatted.label) : t(lang, 'noData')}</strong>
      <span class="metric-note">${latestCi ? escapeHtml(latestCi.name) : escapeHtml(t(lang, 'kpiNoCi'))}</span>
    </div>
    <div class="metric-cell">
      <span class="metric-label">${escapeHtml(t(lang, 'kpiPlayers'))}</span>
      <strong class="metric-value mono">${state.summary ? state.summary.total_players : t(lang, 'noData')}</strong>
      <span class="metric-note">${state.summary ? `${state.summary.active_24h} ${escapeHtml(t(lang, 'kpiActiveToday'))}` : escapeHtml(t(lang, 'kpiNoSupabase'))}</span>
    </div>
  `;

  drawLevels();

  $('nav-count-workflows').textContent = state.runs.length > 0 ? `${state.runs.length}` : t(lang, 'noData');
  $('gh-meta').textContent = state.rateLimited ? t(lang, 'rateLimited') : `${state.runs.length} runs`;
  $('workflows-list').innerHTML =
    state.runs.length === 0
      ? `<div class="empty-inline">${escapeHtml(t(lang, 'noWorkflows'))}</div>`
      : `
        <table>
          <thead>
            <tr>
              <th>${escapeHtml(t(lang, 'thWorkflow'))}</th>
              <th>${escapeHtml(t(lang, 'thStatus'))}</th>
              <th>${escapeHtml(t(lang, 'thBranch'))}</th>
              <th class="th-num">${escapeHtml(t(lang, 'thUpdated'))}</th>
            </tr>
          </thead>
          <tbody>
            ${state.runs
              .slice(0, 8)
              .map((r) => {
                const st = formatCiStatus(r.conclusion ?? r.status);
                return `
                  <tr>
                    <td><a href="${escapeHtml(r.html_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.name)}</a></td>
                    <td><span class="status-tag ${st.cls}">${escapeHtml(st.label)}</span></td>
                    <td class="mono">${escapeHtml(r.head_branch)}</td>
                    <td class="td-num mono">${escapeHtml(timeAgo(r.updated_at, lang))}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      `;

  $('issues-count-meta').textContent = `${state.issues.length}`;
  $('issues-list').innerHTML =
    state.issues.length === 0
      ? `<div class="empty-block"><p class="empty-title">${escapeHtml(t(lang, 'noIssues'))}</p><p class="empty-hint">${escapeHtml(t(lang, 'noIssuesHint'))}</p></div>`
      : state.issues
          .map(
            (item) => `
          <div class="issue-row">
            <div class="issue-main">
              <span class="issue-ico ${item.isPr ? 'is-pr' : 'is-issue'}">${icon(item.isPr ? 'pr' : 'issue')}</span>
              <div>
                <a class="issue-title" href="${escapeHtml(item.html_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>
                <span class="issue-meta mono">#${item.number}, ${escapeHtml(timeAgo(item.updated_at, lang))}</span>
              </div>
            </div>
            <span class="status-tag ${item.isPr ? 'is-ok' : 'is-warn'}">${item.isPr ? 'PR' : 'Issue'}</span>
          </div>
        `,
          )
          .join('');

  const supaTag = $('supabase-mode-badge');
  supaTag.className = `status-tag ${state.connected ? 'is-ok' : 'is-warn'}`;
  supaTag.textContent = t(lang, state.connected ? 'supaLive' : 'supaDisconnected');

  $('player-stats-grid').innerHTML = `
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statWins'))}</span><strong class="mono">${state.summary?.total_wins ?? t(lang, 'noData')}</strong></div>
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statClans'))}</span><strong class="mono">${state.summary?.total_clans ?? t(lang, 'noData')}</strong></div>
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statDailyToday'))}</span><strong class="mono">${state.summary?.daily_today_count ?? t(lang, 'noData')}</strong></div>
    <div class="tel-cell"><span>${escapeHtml(t(lang, 'statDailyAll'))}</span><strong class="mono">${state.summary?.total_daily_scores ?? t(lang, 'noData')}</strong></div>
  `;
  $('funnel-chart-wrap').innerHTML = renderFunnelList(state.funnel, lang);
}

async function refreshAll(): Promise<void> {
  countdown = 60;
  updateCountdownUi();
  const [ops, gh, metrics] = await Promise.all([
    fetchSupabaseOps(),
    fetchGitHubActivity(),
    fetchLevelMetrics(),
  ]);
  state = { ...ops, ...gh, metrics };
  renderAll();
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
  const hide = (): void => tip.classList.add('hidden');
  const place = (target: Element): void => {
    const r = target.getBoundingClientRect();
    const x = Math.min(window.innerWidth - 220, Math.max(12, r.left + r.width / 2 - 104));
    const y = r.top > 150 ? r.top - 10 : r.bottom + 10;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
    tip.style.transform = r.top > 150 ? 'translateY(-100%)' : 'none';
  };
  const showFor = (el: Element): void => {
    const kind = el.getAttribute('data-tip-kind');
    if (kind === 'level') {
      const id = Number(el.getAttribute('data-level-id'));
      const lvl = state.metrics?.levels.find((l) => l.id === id);
      if (!lvl) return;
      tip.innerHTML = `
        <div class="tip-head"><span class="mono">L${lvl.id}</span><span>${escapeHtml(lvl.city)}</span></div>
        <div class="tip-sub">${escapeHtml(lvl.mechanic)}</div>
        <div class="tip-grid">
          <span>${escapeHtml(t(lang, 'thGrid'))}</span><strong class="mono">${escapeHtml(lvl.grid)}</strong>
          <span>${escapeHtml(t(lang, 'thWinRate'))}</span><strong class="mono">${lvl.randomWinRate}%</strong>
          <span>${escapeHtml(t(lang, 'thMoves'))}</span><strong class="mono">${lvl.minMoves}</strong>
          <span>${escapeHtml(t(lang, 'thDock'))}</span><strong class="mono">${lvl.peakDock}/${lvl.dockCapacity}</strong>
          <span>${escapeHtml(t(lang, 'thStates'))}</span><strong class="mono">${lvl.states}</strong>
        </div>
      `;
    } else if (kind === 'lat') {
      const svc = el.getAttribute('data-svc') ?? '';
      const ms = el.getAttribute('data-ms') ?? '';
      const at = el.getAttribute('data-at');
      tip.innerHTML = `
        <div class="tip-head"><span>${escapeHtml(svc)}</span><span class="mono">${escapeHtml(ms)} ms</span></div>
        <div class="tip-sub mono">${escapeHtml(timeAgo(at, lang))}</div>
      `;
    } else return;
    tip.classList.remove('hidden');
    place(el);
  };

  document.addEventListener('pointerover', (e) => {
    const hit = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    if (hit) showFor(hit);
  });
  document.addEventListener('pointerout', (e) => {
    if ((e.target as Element | null)?.closest?.('[data-tip-kind]')) hide();
  });
  document.addEventListener('focusin', (e) => {
    const hit = (e.target as Element | null)?.closest?.('[data-tip-kind]');
    if (hit) showFor(hit);
  });
  document.addEventListener('focusout', (e) => {
    if ((e.target as Element | null)?.closest?.('[data-tip-kind]')) hide();
  });
  window.addEventListener('scroll', hide, { passive: true });
}

function bindNavHighlight(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-nav]'));
  const activate = (key: string): void => {
    links.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === key));
  };
  const syncScroll = (): void => {
    if (window.scrollY < 80) {
      activate('overview');
      return;
    }
    const probeY = 140;
    let current = 'overview';
    for (const id of ['overview', 'services', 'levels', 'workflows', 'telemetry']) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= probeY) current = id;
    }
    activate(current);
  };
  links.forEach((a) => a.addEventListener('click', () => activate(a.dataset.nav ?? 'overview')));
  window.addEventListener('scroll', syncScroll, { passive: true });
  syncScroll();
}

// Init
$('brand-mark-slot').innerHTML = brandMarkSvg();
hydrateIcons(document);
applyLabels();
bindTooltip();
bindNavHighlight();

$('btn-dash-lang').addEventListener('click', () => {
  lang = lang === 'en' ? 'vi' : 'en';
  localStorage.setItem('bike_match_lang', lang);
  applyLabels();
  renderAll();
  updateCountdownUi();
});

$('btn-auto-toggle').addEventListener('click', () => {
  autoRefresh = !autoRefresh;
  applyLabels();
  updateCountdownUi();
});

$('btn-refresh').addEventListener('click', () => {
  showToast(t(lang, 'refreshingToast'));
  void refreshAll();
});

$('btn-run-probe').addEventListener('click', async () => {
  const btn = $<HTMLButtonElement>('btn-run-probe');
  btn.disabled = true;
  $('label-probe').textContent = t(lang, 'probing');
  const out = await triggerLiveHealthProbe();
  btn.disabled = false;
  $('label-probe').textContent = t(lang, 'probe');
  showToast(out.skipped ? out.message : out.ok ? t(lang, 'probeOkToast') : out.message || t(lang, 'probeDegradedToast'));
  await refreshAll();
});

document.querySelectorAll<HTMLButtonElement>('[data-chart-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    levelView.chartMode = (btn.dataset.chartMode as LevelChartMode) ?? 'winRate';
    document.querySelectorAll<HTMLButtonElement>('[data-chart-mode]').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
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

void refreshAll();

window.setInterval(() => {
  if (!autoRefresh) return;
  countdown -= 1;
  if (countdown <= 0) void refreshAll();
  updateCountdownUi();
}, 1000);
