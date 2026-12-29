import { escapeHtml } from '../ui/escape-html.ts';
import { renderDockTicks, renderLevelsChart, type LevelChartMode } from './charts.ts';
import type { DashboardLevelMetric, DashboardMetricsFile } from './data-sources.ts';
import { t, timeAgo, type Lang } from './i18n.ts';
import { icon } from './icons.ts';

export type ChapterFilter = 'all' | 'classic' | 'mechanics' | 'grand' | 'hard';
export type SortKey = 'id' | 'minMoves' | 'randomWinRate' | 'states';

export interface LevelsViewState {
  chartMode: LevelChartMode;
  chapterFilter: ChapterFilter;
  searchTerm: string;
  sortKey: SortKey;
  sortAsc: boolean;
}

export function getFilteredLevels(metrics: DashboardMetricsFile, v: LevelsViewState): DashboardLevelMetric[] {
  const q = v.searchTerm.trim().toLowerCase();
  const filtered = metrics.levels.filter((lvl) => {
    if (v.chapterFilter === 'classic' && lvl.id > 6) return false;
    if (v.chapterFilter === 'mechanics' && (lvl.id < 7 || lvl.id > 10)) return false;
    if (v.chapterFilter === 'grand' && lvl.id < 11) return false;
    if (v.chapterFilter === 'hard' && lvl.randomWinRate >= 1) return false;
    if (q && !lvl.city.toLowerCase().includes(q) && !lvl.mechanic.toLowerCase().includes(q) && !`l${lvl.id}`.includes(q)) {
      return false;
    }
    return true;
  });
  return filtered.sort((a, b) => (a[v.sortKey] - b[v.sortKey]) * (v.sortAsc ? 1 : -1));
}

export function renderLevelsPanel(
  metrics: DashboardMetricsFile | null,
  v: LevelsViewState,
  lang: Lang,
  onResetFilter: () => void,
  onSort: (key: SortKey) => void,
): void {
  const chartWrap = document.getElementById('levels-chart-wrap')!;
  const tableWrap = document.getElementById('levels-table-wrap')!;
  const metaEl = document.getElementById('levels-meta')!;
  const navCount = document.getElementById('nav-count-levels')!;

  if (!metrics) {
    chartWrap.innerHTML = `<div class="empty-inline">${escapeHtml(t(lang, 'noData'))}</div>`;
    tableWrap.innerHTML = '';
    return;
  }

  navCount.textContent = `${metrics.totalLevels}`;
  metaEl.textContent = `${metrics.solvableCount}/${metrics.totalLevels} ${t(lang, 'statusSolvable').toLowerCase()}, ${timeAgo(metrics.generatedAt, lang)}`;
  chartWrap.innerHTML = renderLevelsChart(metrics.levels, v.chartMode, lang);

  const rows = getFilteredLevels(metrics, v);
  if (rows.length === 0) {
    tableWrap.innerHTML = `
      <div class="empty-block">
        <p class="empty-title">${escapeHtml(t(lang, 'noLevelsMatch'))}</p>
        <button type="button" class="btn btn-quiet empty-action" id="btn-reset-filter">${escapeHtml(t(lang, 'clearFilter'))}</button>
      </div>
    `;
    document.getElementById('btn-reset-filter')?.addEventListener('click', onResetFilter);
    return;
  }

  const sortHeader = (key: SortKey, label: string, num = false): string => {
    const active = v.sortKey === key ? ' is-sorted' : '';
    return `<th class="${num ? 'th-num' : ''}"><button type="button" class="sort-btn${active}" data-sort="${key}">${escapeHtml(label)}${icon('arrowUpDown')}</button></th>`;
  };

  tableWrap.innerHTML = `
    <table>
      <thead>
        <tr>
          ${sortHeader('id', t(lang, 'thLevel'))}
          <th>${escapeHtml(t(lang, 'thCity'))}</th>
          <th>${escapeHtml(t(lang, 'thGrid'))}</th>
          <th>${escapeHtml(t(lang, 'thMechanic'))}</th>
          <th>${escapeHtml(t(lang, 'thDock'))}</th>
          ${sortHeader('minMoves', t(lang, 'thMoves'), true)}
          ${sortHeader('randomWinRate', t(lang, 'thWinRate'), true)}
          ${sortHeader('states', t(lang, 'thStates'), true)}
          <th class="th-num">${escapeHtml(t(lang, 'thStatus'))}</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (l) => `
          <tr>
            <td class="mono">L${l.id}</td>
            <td>${escapeHtml(l.city)}</td>
            <td class="mono">${escapeHtml(l.grid)}</td>
            <td>${escapeHtml(l.mechanic)}</td>
            <td>${renderDockTicks(l.peakDock, l.dockCapacity)}</td>
            <td class="td-num mono">${l.minMoves}</td>
            <td class="td-num mono">${l.randomWinRate}%</td>
            <td class="td-num mono">${l.states}</td>
            <td class="td-num"><span class="status-tag ${l.solvable ? 'is-ok' : 'is-err'}">${escapeHtml(t(lang, l.solvable ? 'statusSolvable' : 'statusBroken'))}</span></td>
          </tr>
        `,
          )
          .join('')}
      </tbody>
    </table>
  `;

  tableWrap.querySelectorAll<HTMLButtonElement>('[data-sort]').forEach((btn) => {
    btn.addEventListener('click', () => onSort(btn.dataset.sort as SortKey));
  });
}
