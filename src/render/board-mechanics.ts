import type { GameState, KeyColor } from '../core/types.ts';
import { getSignalMovesUntilFlip, isSignalRed } from '../core/engine.ts';
import { drawRoundedRect, getCellTopLeft, type BoardMetrics } from './board-types.ts';

export const KEY_COLOR_TOKENS: Record<KeyColor, { fill: string; border: string; glow: string }> = {
  gold: { fill: '#FACC15', border: '#78350F', glow: 'rgba(250, 204, 21, 0.45)' },
  cyan: { fill: '#22D3EE', border: '#155E75', glow: 'rgba(34, 211, 238, 0.45)' },
  ruby: { fill: '#FB7185', border: '#881337', glow: 'rgba(251, 113, 133, 0.45)' },
};

export function renderColoredPadlock(
  ctx: CanvasRenderingContext2D,
  tlX: number,
  tlY: number,
  cellSize: number,
  badgeX: number,
  badgeY: number,
  lockColor: KeyColor
): void {
  const tok = KEY_COLOR_TOKENS[lockColor];
  ctx.strokeStyle = tok.fill;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([4, 3]);
  drawRoundedRect(ctx, tlX + 2, tlY + 2, cellSize - 4, cellSize - 4, 8);
  ctx.stroke();
  ctx.setLineDash([]);

  const s = Math.min(1, Math.max(0.42, cellSize / 54));
  ctx.fillStyle = tok.fill;
  drawRoundedRect(ctx, badgeX - 11 * s, badgeY - 4 * s, 22 * s, 16 * s, 4 * s);
  ctx.fill();
  ctx.strokeStyle = tok.border;
  ctx.lineWidth = Math.max(1.2, 2.2 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(badgeX, badgeY - 5 * s, 7 * s, Math.PI, 0);
  ctx.lineWidth = Math.max(1.3, 2.6 * s);
  ctx.stroke();
  ctx.fillStyle = tok.border;
  ctx.beginPath();
  ctx.arc(badgeX, badgeY + 4 * s, Math.max(1.2, 2.3 * s), 0, Math.PI * 2);
  ctx.fill();
}

export function renderColoredKeyBadge(
  ctx: CanvasRenderingContext2D,
  tlX: number,
  tlY: number,
  boxW: number,
  pulse: number,
  keyColor: KeyColor
): void {
  const tok = KEY_COLOR_TOKENS[keyColor];
  const s = Math.min(1, Math.max(0.42, boxW / 54));
  const kx = tlX + boxW - Math.max(7, 15 * s);
  const ky = tlY + Math.max(7, 14 * s) + pulse * 1.4 * s;
  ctx.save();
  ctx.translate(kx, ky);
  ctx.scale(s, s);
  // Crisp high-contrast backing medallion so Gold/Ruby/Cyan keys pop on any bike paint color
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.rotate(-0.48);
  ctx.strokeStyle = tok.border;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(8.5, 0);
  ctx.moveTo(5, 0);
  ctx.lineTo(5, 3.8);
  ctx.moveTo(8.5, 0);
  ctx.lineTo(8.5, 3.8);
  ctx.stroke();
  ctx.strokeStyle = tok.fill;
  ctx.lineWidth = 2.7;
  ctx.stroke();
  ctx.fillStyle = tok.fill;
  ctx.strokeStyle = tok.border;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-4.5, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-4.5, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderTrafficSignals(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  m: BoardMetrics,
  clockMs: number
): void {
  const signals = state.level.signals ?? [];
  if (signals.length === 0) return;

  const pulse = 0.5 + 0.5 * Math.sin(clockMs * 0.007);
  for (const sig of signals) {
    const tl = getCellTopLeft(m, sig.x, sig.y);
    const cx = tl.x + m.cellSize / 2;
    const cy = tl.y + m.cellSize / 2;
    const isRed = isSignalRed(sig, state.moves);
    const remaining = getSignalMovesUntilFlip(sig, state.moves);

    // Subtle crosswalk base or red gate bars across the road cell
    drawRoundedRect(ctx, tl.x + 3, tl.y + 3, m.cellSize - 6, m.cellSize - 6, 10);
    ctx.fillStyle = isRed
      ? `rgba(220, 38, 38, ${0.22 + pulse * 0.08})`
      : 'rgba(16, 185, 129, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isRed ? '#F87171' : '#34D399';
    ctx.setLineDash(isRed ? [] : [5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isRed) {
      // Closed barrier stripe hints
      ctx.strokeStyle = 'rgba(254, 202, 202, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tl.x + 8, cy);
      ctx.lineTo(tl.x + m.cellSize - 8, cy);
      ctx.stroke();
    }

    // Signal housing pill in center
    const hw = Math.min(28, m.cellSize * 0.44);
    const hh = Math.min(44, m.cellSize * 0.72);
    drawRoundedRect(ctx, cx - hw / 2, cy - hh / 2, hw, hh, 8);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = isRed ? '#FCA5A5' : '#6EE7B7';
    ctx.stroke();

    const lampR = hw * 0.27;
    // Top red lamp
    ctx.beginPath();
    ctx.arc(cx, cy - hh * 0.22, lampR, 0, Math.PI * 2);
    ctx.fillStyle = isRed ? '#EF4444' : '#450A0A';
    ctx.fill();
    if (isRed) {
      ctx.fillStyle = 'rgba(254, 202, 202, 0.85)';
      ctx.beginPath();
      ctx.arc(cx - lampR * 0.28, cy - hh * 0.22 - lampR * 0.28, lampR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom green lamp
    ctx.beginPath();
    ctx.arc(cx, cy + hh * 0.22, lampR, 0, Math.PI * 2);
    ctx.fillStyle = isRed ? '#064E3B' : '#10B981';
    ctx.fill();
    if (!isRed) {
      ctx.fillStyle = 'rgba(209, 250, 229, 0.85)';
      ctx.beginPath();
      ctx.arc(cx - lampR * 0.28, cy + hh * 0.22 - lampR * 0.28, lampR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moves-left countdown chip in corner (scaled proportionally to cell size)
    const bs = Math.min(1, Math.max(0.48, m.cellSize / 54));
    const br = Math.max(5.5, 9.5 * bs);
    const bx = tl.x + m.cellSize - Math.max(6, 11 * bs);
    const by = tl.y + Math.max(6, 11 * bs);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.6 * bs);
    ctx.strokeStyle = isRed ? '#F87171' : '#34D399';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.max(7, Math.round(10.5 * bs))}px Fredoka, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(remaining), bx, by + 0.5);
  }
}

export function renderMysteryTarp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  pulse: number
): void {
  const tw = boxW * 0.84;
  const th = boxH * 0.82;
  ctx.save();
  ctx.translate(cx, cy);

  // Soft ground contact AO shadow under draped motorbike cover
  ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
  ctx.beginPath();
  ctx.ellipse(1.5, th * 0.42, tw * 0.44, Math.max(7, th * 0.14), 0, 0, Math.PI * 2);
  ctx.fill();

  // Contoured draped fabric silhouette hinting handlebars at top & flared hem at bottom
  const drawTarpPath = (): void => {
    ctx.beginPath();
    ctx.moveTo(-tw * 0.34, -th * 0.38);
    ctx.quadraticCurveTo(0, -th * 0.50, tw * 0.34, -th * 0.38); // mirrors/bars dome
    ctx.bezierCurveTo(tw * 0.46, -th * 0.24, tw * 0.42, -th * 0.04, tw * 0.48, th * 0.22);
    ctx.quadraticCurveTo(tw * 0.30, th * 0.44, tw * 0.14, th * 0.38);
    ctx.quadraticCurveTo(0, th * 0.46, -tw * 0.16, th * 0.38);
    ctx.quadraticCurveTo(-tw * 0.34, th * 0.44, -tw * 0.48, th * 0.22);
    ctx.bezierCurveTo(-tw * 0.42, -th * 0.02, -tw * 0.46, -th * 0.24, -tw * 0.34, -th * 0.38);
    ctx.closePath();
  };

  drawTarpPath();
  const grad = ctx.createLinearGradient(-tw * 0.48, -th * 0.48, tw * 0.48, th * 0.48);
  grad.addColorStop(0, '#94A3B8');
  grad.addColorStop(0.32, '#64748B');
  grad.addColorStop(0.7, '#334155');
  grad.addColorStop(1, '#1E293B');
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip diagonal woven canvas texture & draped folds inside the cover silhouette
  ctx.save();
  drawTarpPath();
  ctx.clip();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
  ctx.lineWidth = 1;
  for (let d = -tw; d < tw * 1.4; d += 6) {
    ctx.beginPath();
    ctx.moveTo(d, -th * 0.6);
    ctx.lineTo(d - th * 0.7, th * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(d, -th * 0.6);
    ctx.lineTo(d + th * 0.7, th * 0.6);
    ctx.stroke();
  }

  // Draped soft fold highlights & shadows (seat bump + handlebars drape)
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-tw * 0.30, -th * 0.28);
  ctx.quadraticCurveTo(0, -th * 0.40, tw * 0.28, -th * 0.24);
  ctx.moveTo(-tw * 0.40, th * 0.08);
  ctx.quadraticCurveTo(-tw * 0.08, th * 0.24, tw * 0.34, th * 0.02);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.44)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-tw * 0.38, -th * 0.08);
  ctx.quadraticCurveTo(0, th * 0.08, tw * 0.38, -th * 0.06);
  ctx.stroke();

  // Yellow tie-down hem strap across bottom
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(-tw * 0.44, th * 0.27);
  ctx.quadraticCurveTo(0, th * 0.35, tw * 0.44, th * 0.27);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Outer crisp stitched edge
  drawTarpPath();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  // Center question emblem badge
  const br = Math.min(14, Math.min(tw, th) * 0.26) + pulse * 0.8;
  ctx.beginPath();
  ctx.arc(0, -2, br, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  ctx.font = `800 ${Math.round(br * 1.25)}px Fredoka, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, -1);

  ctx.restore();
}
