import { escapeHtml } from '../ui/escape-html.ts';
import type { DashboardLevelMetric, HealthLogRow, LevelFunnelRow } from './data-sources.ts';
import { t, type Lang } from './i18n.ts';

export type LevelChartMode = 'winRate' | 'minMoves' | 'states';

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

function niceCeil(maxVal: number, step: number): number {
  if (maxVal <= 0) return step;
  return Math.ceil(maxVal / step) * step;
}

/**
 * Gridded smooth SVG latency chart with subtle neutral area fill,
 * dashed median reference line, and keyboard-focusable probe dots.
 */
export function renderLatencyChart(logs: HealthLogRow[], lang: Lang): string {
  const valid = logs.filter((l) => l.ok && l.latency_ms > 0).slice(0, 28).reverse();
  if (valid.length < 2) {
    return `<div class="empty-inline">${escapeHtml(t(lang, 'latEmpty'))}</div>`;
  }

  const w = 480;
  const h = 196;
  const padL = 42;
  const padR = 12;
  const padT = 18;
  const padB = 26;
  const cw = w - padL - padR;
  const ch = h - padT - padB;

  const rawMax = Math.max(...valid.map((v) => v.latency_ms));
  const yMax = niceCeil(rawMax, rawMax > 400 ? 100 : 50);
  const med = median(valid.map((v) => v.latency_ms));
  const latest = valid[valid.length - 1].latency_ms;
  const stepX = cw / Math.max(1, valid.length - 1);

  const coords = valid.map((v, i) => ({
    x: padL + i * stepX,
    y: padT + ch - (v.latency_ms / yMax) * ch,
    row: v,
  }));

  // Build smooth cubic path using midpoint tension
  let lineD = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const p0 = coords[i - 1];
    const p1 = coords[i];
    const cx = (p0.x + p1.x) / 2;
    lineD += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + ch).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + ch).toFixed(1)} Z`;

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = padT + ch - ratio * ch;
      const label = Math.round(ratio * yMax);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(241,240,236,0.08)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#8D8B84" font-size="10.5" font-family="IBM Plex Mono, monospace">${label}</text>
      `;
    })
    .join('');

  const medY = padT + ch - (med / yMax) * ch;

  const dots = coords
    .map((c, idx) => {
      const isLast = idx === coords.length - 1;
      const tipTitle = escapeHtml(`${c.row.service_name} · ${c.row.latency_ms} ms`);
      return `
        <circle
          class="lat-pt${isLast ? ' is-last' : ''}"
          cx="${c.x.toFixed(1)}"
          cy="${c.y.toFixed(1)}"
          r="${isLast ? 3.5 : 3}"
          tabindex="0"
          role="img"
          aria-label="${tipTitle}"
          data-tip-kind="lat"
          data-svc="${escapeHtml(c.row.service_name)}"
          data-ms="${c.row.latency_ms}"
          data-at="${escapeHtml(c.row.checked_at)}"
        />
      `;
    })
    .join('');

  return `
    <div class="chart-stats-row">
      <div class="chart-stat"><span>${escapeHtml(t(lang, 'latPeak'))}</span><strong class="mono">${rawMax} ms</strong></div>
      <div class="chart-stat"><span>${escapeHtml(t(lang, 'latP50'))}</span><strong class="mono">${med} ms</strong></div>
      <div class="chart-stat"><span>${escapeHtml(t(lang, 'latLatest'))}</span><strong class="mono is-accent">${latest} ms</strong></div>
    </div>
    <svg class="dash-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(t(lang, 'secLatency'))}">
      <defs>
        <linearGradient id="latFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#E8A331" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#E8A331" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${gridLines}
      <line x1="${padL}" y1="${medY.toFixed(1)}" x2="${w - padR}" y2="${medY.toFixed(1)}" stroke="rgba(232,163,49,0.4)" stroke-dasharray="3 4" stroke-width="1"/>
      <path d="${areaD}" fill="url(#latFill)"/>
      <path d="${lineD}" fill="none" stroke="#E8A331" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
      <text x="${padL}" y="${h - 6}" fill="#8D8B84" font-size="10" font-family="IBM Plex Mono, monospace">${escapeHtml(t(lang, 'latOldest'))} (${valid.length})</text>
      <text x="${w - padR}" y="${h - 6}" text-anchor="end" fill="#8D8B84" font-size="10" font-family="IBM Plex Mono, monospace">${escapeHtml(t(lang, 'latLatestAxis'))}</text>
    </svg>
  `;
}

/**
 * Centerpiece 25-level Vietnam route & solver telemetry plot.
 * Single-hue discipline: calm neutral bars with amber focus/active highlight
 * and subtle red only if a level fails solvability.
 */
export function renderLevelsChart(
  levels: DashboardLevelMetric[],
  mode: LevelChartMode,
  lang: Lang,
): string {
  if (levels.length === 0) return '';

  const w = 1040;
  const h = 264;
  const padL = 48;
  const padR = 16;
  const padT = 26;
  const padB = 34;
  const cw = w - padL - padR;
  const ch = h - padT - padB;

  const valueOf = (l: DashboardLevelMetric): number =>
    mode === 'winRate' ? l.randomWinRate : mode === 'minMoves' ? l.minMoves : l.states;

  const rawMax = Math.max(...levels.map(valueOf));
  const yMax =
    mode === 'winRate'
      ? 100
      : mode === 'minMoves'
        ? niceCeil(rawMax, 10)
        : niceCeil(rawMax, 400);

  const ticks = mode === 'winRate' ? [0, 25, 50, 75, 100] : [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];
  const unitSuffix = mode === 'winRate' ? '%' : '';

  const gridLines = ticks
    .map((tick) => {
      const val = Math.round(tick);
      const y = padT + ch - (tick / yMax) * ch;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(241,240,236,0.07)" stroke-width="1"/>
        <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#8D8B84" font-size="10.5" font-family="IBM Plex Mono, monospace">${val}${unitSuffix}</text>
      `;
    })
    .join('');

  const slotW = cw / levels.length;
  const barW = Math.min(24, Math.max(8, slotW * 0.58));

  // Subtle chapter divider hairlines when full level roster is visible
  let chapterMarkup = '';
  if (levels.length >= 11) {
    const splits = [
      { afterIdx: 6, startIdx: 0, label: t(lang, 'tierClassic') },
      { afterIdx: 10, startIdx: 6, label: t(lang, 'tierMechanics') },
      { afterIdx: levels.length, startIdx: 10, label: t(lang, 'tierGrand') },
    ];
    chapterMarkup = splits
      .map((sp) => {
        const xLeft = padL + sp.startIdx * slotW;
        const xRight = padL + sp.afterIdx * slotW;
        const midX = (xLeft + xRight) / 2;
        const divider =
          sp.startIdx > 0
            ? `<line x1="${xLeft.toFixed(1)}" y1="${padT - 12}" x2="${xLeft.toFixed(1)}" y2="${(padT + ch).toFixed(1)}" stroke="rgba(241,240,236,0.12)" stroke-dasharray="2 3"/>`
            : '';
        return `${divider}<text x="${midX.toFixed(1)}" y="${padT - 10}" text-anchor="middle" fill="#8D8B84" font-size="10.5" font-family="IBM Plex Sans, sans-serif">${escapeHtml(sp.label)}</text>`;
      })
      .join('');
  }

  // Smooth trend overlay line for winRate or minMoves
  const linePts = levels.map((lvl, idx) => {
    const v = valueOf(lvl);
    return {
      x: padL + idx * slotW + slotW / 2,
      y: padT + ch - (Math.max(0, v) / yMax) * ch,
    };
  });

  const trendPath = linePts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const bars = levels
    .map((lvl, idx) => {
      const val = valueOf(lvl);
      const cx = padL + idx * slotW + slotW / 2;
      const x = cx - barW / 2;
      const rawH = (Math.max(0, val) / yMax) * ch;
      const bh = val === 0 ? 2 : Math.max(3, rawH);
      const y = padT + ch - bh;
      const isHighlight = !lvl.solvable || (mode === 'winRate' && val < 1) || (mode !== 'winRate' && lvl.id === levels.length);
      const cls = !lvl.solvable ? 'lvl-bar is-err' : isHighlight ? 'lvl-bar is-accent' : 'lvl-bar';
      const label = escapeHtml(`L${lvl.id} ${lvl.city}: ${val}${unitSuffix}`);
      return `
        <g
          class="lvl-bar-group"
          tabindex="0"
          role="img"
          aria-label="${label}"
          data-tip-kind="level"
          data-level-id="${lvl.id}"
        >
          <rect x="${(padL + idx * slotW).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${ch}" fill="transparent"/>
          <rect class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3"/>
          <text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#8D8B84" font-size="10" font-family="IBM Plex Mono, monospace">${lvl.id}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg class="dash-svg dash-svg-levels" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(t(lang, 'secLevels'))}">
      ${gridLines}
      ${chapterMarkup}
      ${bars}
      <path d="${trendPath}" fill="none" stroke="rgba(232,163,49,0.72)" stroke-width="1.5" stroke-linejoin="round" pointer-events="none"/>
      <line x1="${padL}" y1="${padT + ch}" x2="${w - padR}" y2="${padT + ch}" stroke="rgba(241,240,236,0.16)" stroke-width="1"/>
    </svg>
  `;
}

export function renderFunnelList(rows: LevelFunnelRow[], lang: Lang): string {
  if (rows.length === 0) {
    return `
      <div class="empty-block">
        <p class="empty-title">${escapeHtml(t(lang, 'noFunnel'))}</p>
        <p class="empty-hint">${escapeHtml(t(lang, 'noFunnelHint'))}</p>
      </div>
    `;
  }
  const top = rows.slice(0, 8);
  const maxClears = Math.max(1, ...top.map((r) => r.clears));
  const clearsLabel = escapeHtml(t(lang, 'clearsUnit'));

  return `
    <div class="funnel-list">
      ${top
        .map((r) => {
          const pct = Math.max(4, Math.round((r.clears / maxClears) * 100));
          const label = escapeHtml(r.level_file.replace('.json', '').replace('level-', 'L'));
          return `
            <div class="funnel-row">
              <span class="funnel-lvl mono">${label}</span>
              <div class="funnel-track" aria-hidden="true">
                <svg class="funnel-svg" viewBox="0 0 100 8" preserveAspectRatio="none">
                  <rect x="0" y="0" width="${pct}" height="8" rx="1" fill="#E8A331"/>
                </svg>
              </div>
              <span class="funnel-val mono">${r.clears} ${clearsLabel}</span>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

export function renderDockTicks(peak: number, cap: number): string {
  const slots = Math.max(1, cap);
  const ticks = Array.from({ length: slots }, (_, idx) => {
    const filled = idx < peak;
    const tight = filled && peak >= slots - 2;
    const cls = filled ? (tight ? 'dock-tick is-warn' : 'dock-tick is-on') : 'dock-tick';
    return `<span class="${cls}"></span>`;
  }).join('');
  return `<span class="dock-meter" title="${peak}/${cap} slots"><span class="dock-ticks">${ticks}</span><span class="mono dock-num">${peak}/${cap}</span></span>`;
}
