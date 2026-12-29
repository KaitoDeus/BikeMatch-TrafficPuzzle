import { escapeHtml } from '../ui/escape-html.ts';
import type { DashboardLevelMetric, HealthLogRow, LevelFunnelRow } from './data-sources.ts';

export function renderLatencySparkline(logs: HealthLogRow[]): string {
  const valid = logs.filter((l) => l.ok && l.latency_ms > 0).slice(0, 32).reverse();
  if (valid.length < 2) {
    return `<div class="empty-state">Waiting for ≥2 health probes to plot latency history.</div>`;
  }
  const w = 600;
  const h = 110;
  const padX = 28;
  const padY = 18;
  const maxLat = Math.max(200, ...valid.map((v) => v.latency_ms));
  const stepX = (w - padX * 2) / Math.max(1, valid.length - 1);

  const pts = valid
    .map((v, i) => {
      const x = padX + i * stepX;
      const y = h - padY - ((v.latency_ms / maxLat) * (h - padY * 2));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Service response latency trend">
      <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" stroke="rgba(148,163,184,0.22)" />
      <text x="${padX}" y="12" fill="#94a3b8" font-size="10">Peak ${maxLat} ms</text>
      <text x="${w - padX}" y="12" text-anchor="end" fill="#94a3b8" font-size="10">Latest ${valid[valid.length - 1].latency_ms} ms</text>
      <polyline fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />
    </svg>
  `;
}

export function renderLevelsBarChart(levels: DashboardLevelMetric[]): string {
  if (levels.length === 0) return '';
  const w = 960;
  const h = 170;
  const padL = 34;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const barSlot = chartW / levels.length;
  const barW = Math.max(10, barSlot * 0.62);

  const bars = levels
    .map((lvl, idx) => {
      const x = padL + idx * barSlot + (barSlot - barW) / 2;
      const pct = Math.max(2, Math.min(100, lvl.randomWinRate));
      const bh = (pct / 100) * chartH;
      const y = padT + chartH - bh;
      const fill = !lvl.solvable ? '#f43f5e' : lvl.randomWinRate >= 25 ? '#10b981' : lvl.randomWinRate >= 3 ? '#38bdf8' : '#f59e0b';
      return `
        <g>
          <title>L${lvl.id} ${escapeHtml(lvl.city)} · Win Rate ${lvl.randomWinRate}% · minMoves=${lvl.minMoves}</title>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${fill}" />
          <text x="${(x + barW / 2).toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#94a3b8" font-size="9.5">L${lvl.id}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Random win rate across Levels 1 to 25">
      <line x1="${padL}" y1="${padT + chartH}" x2="${w - padR}" y2="${padT + chartH}" stroke="rgba(148,163,184,0.28)" />
      <text x="4" y="${padT + 8}" fill="#94a3b8" font-size="9.5">100%</text>
      <text x="4" y="${padT + chartH}" fill="#94a3b8" font-size="9.5">0%</text>
      ${bars}
    </svg>
  `;
}

export function renderFunnelChart(rows: LevelFunnelRow[]): string {
  if (rows.length === 0) {
    return `<div class="empty-state">No verified server level clears yet.</div>`;
  }
  const top = rows.slice(0, 10);
  const maxClears = Math.max(1, ...top.map((r) => r.clears));
  const items = top
    .map((r) => {
      const pct = Math.max(4, Math.round((r.clears / maxClears) * 100));
      const label = escapeHtml(r.level_file.replace('.json', '').replace('level-', 'L'));
      return `
        <div style="display:flex;align-items:center;gap:8px;font-size:12px;margin-top:6px;">
          <span style="width:28px;color:#cbd5e1;font-weight:700;">${label}</span>
          <div style="flex:1;height:10px;background:rgba(148,163,184,0.18);border-radius:999px;overflow:hidden;">
            <span style="display:block;height:100%;width:${pct}%;background:#10b981;"></span>
          </div>
          <span class="tabular" style="width:58px;text-align:right;color:#94a3b8;">${r.clears} clr</span>
        </div>
      `;
    })
    .join('');
  return `<div>${items}</div>`;
}
