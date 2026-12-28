import type { BikeColor, BikeEntity, GameState } from '../core/types.ts';
import { getBikeCells, getDirectionDelta } from '../core/engine.ts';
import { BIKE_PALETTE } from '../ui/design-tokens.ts';
import type { SpriteSheetManager } from './spritesheet.ts';
import {
  drawRoundedRect,
  getCellTopLeft,
  type BoardMetrics,
  type FlyingBikeAnim,
  type MatchSequenceAnim,
} from './board-types.ts';
import { drawBikeWithFallback } from './board-vfx.ts';

export interface RoadCache {
  canvas: HTMLCanvasElement | null;
  key: string;
}

export function renderBoardBase(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  m: BoardMetrics,
  cache: RoadCache
): void {
  drawRoundedRect(ctx, m.boardX - 4, m.boardY - 4, m.boardW + 8, m.boardH + 8, 20);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  drawRoundedRect(ctx, m.boardX - 2, m.boardY - 2, m.boardW + 4, m.boardH + 4, 18);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const w = Math.max(1, Math.round(m.boardW));
  const h = Math.max(1, Math.round(m.boardH));
  const roadKey = `${w}:${h}:${state.level.cols}`;
  if (!cache.canvas || cache.key !== roadKey) {
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    if (octx) {
      const grad = octx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#363D47');
      grad.addColorStop(0.55, '#2C323B');
      grad.addColorStop(1, '#232830');
      octx.fillStyle = grad;
      octx.fillRect(0, 0, w, h);

      let seed = 1337;
      const count = Math.min(4500, Math.floor((w * h) / 28));
      for (let i = 0; i < count; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const px = seed % w;
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const py = seed % h;
        octx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.038)' : 'rgba(0,0,0,0.09)';
        octx.fillRect(px, py, 1.5, 1.5);
      }

      octx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      for (let c = 0; c < state.level.cols; c++) {
        const lx = m.pad + c * (m.cellSize + m.gap) + m.cellSize * 0.5;
        octx.fillRect(lx - m.cellSize * 0.22, 8, 5.5, h - 16);
        octx.fillRect(lx + m.cellSize * 0.14, 8, 5.5, h - 16);
      }

      octx.strokeStyle = 'rgba(226, 232, 240, 0.19)';
      octx.lineWidth = 1.8;
      octx.setLineDash([9, 11]);
      for (let c = 1; c < state.level.cols; c++) {
        const divX = m.pad + c * (m.cellSize + m.gap) - m.gap * 0.5;
        octx.beginPath();
        octx.moveTo(divX, 12);
        octx.lineTo(divX, h - Math.max(18, m.cellSize * 0.95));
        octx.stroke();
      }
      octx.setLineDash([]);

      const stopY = m.pad + (state.level.rows - 1) * (m.cellSize + m.gap) - m.gap * 0.5;
      if (state.level.rows >= 2) {
        octx.fillStyle = 'rgba(241, 245, 249, 0.24)';
        octx.fillRect(m.pad, stopY - 1.5, w - m.pad * 2, 3);
      }

      for (let ry = 14; ry < h - 14; ry += 28) {
        const isYellow = Math.floor(ry / 28) % 2 === 0;
        octx.fillStyle = isYellow ? 'rgba(250, 204, 21, 0.30)' : 'rgba(148, 163, 184, 0.22)';
        octx.fillRect(0, ry, 4, 18);
        octx.fillRect(w - 4, ry, 4, 18);
      }

      const sunGlaze = octx.createLinearGradient(0, 0, w, h);
      sunGlaze.addColorStop(0, 'rgba(255, 247, 224, 0.065)');
      sunGlaze.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
      sunGlaze.addColorStop(1, 'rgba(2, 6, 23, 0.14)');
      octx.fillStyle = sunGlaze;
      octx.fillRect(0, 0, w, h);
    }
    cache.canvas = off;
    cache.key = roadKey;
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(m.boardX, m.boardY, m.boardW, m.boardH, 16);
  ctx.clip();
  if (cache.canvas) {
    ctx.drawImage(cache.canvas, m.boardX, m.boardY, m.boardW, m.boardH);
  }
  ctx.restore();
}

export function renderEmptyRoadCells(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  m: BoardMetrics
): void {
  const occupied = new Set<string>();
  for (const o of state.level.obstacles ?? []) occupied.add(`${o.x},${o.y}`);
  for (const g of state.garages) occupied.add(`${g.x},${g.y}`);
  for (const b of state.bikes) {
    for (const c of getBikeCells(b)) occupied.add(`${c.x},${c.y}`);
  }

  const garageExits = new Set<string>();
  for (const g of state.garages) {
    const { dx, dy } = getDirectionDelta(g.direction);
    garageExits.add(`${g.x + dx},${g.y + dy}`);
  }

  const { rows, cols } = state.level;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const key = `${x},${y}`;
      if (occupied.has(key)) continue;
      const tl = getCellTopLeft(m, x, y);
      const cx = tl.x + m.cellSize / 2;
      const cy = tl.y + m.cellSize / 2;

      if (y === rows - 1) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.18)';
        const stripeW = m.cellSize * 0.15;
        const stripeH = m.cellSize * 0.32;
        for (const offset of [-0.26, 0, 0.26]) {
          drawRoundedRect(ctx, cx + offset * m.cellSize - stripeW / 2, cy - stripeH / 2 + 5, stripeW, stripeH, 2);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.26)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - m.cellSize * 0.24);
        ctx.lineTo(cx, cy - m.cellSize * 0.12);
        ctx.lineTo(cx + 7, cy - m.cellSize * 0.24);
        ctx.stroke();
      } else if (garageExits.has(key)) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        drawRoundedRect(ctx, tl.x + 5, tl.y + 5, m.cellSize - 10, m.cellSize - 10, 6);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = 1.4;
        const p = 7;
        const l = 6;
        ctx.beginPath();
        ctx.moveTo(tl.x + p, tl.y + p + l);
        ctx.lineTo(tl.x + p, tl.y + p);
        ctx.lineTo(tl.x + p + l, tl.y + p);
        ctx.moveTo(tl.x + m.cellSize - p - l, tl.y + m.cellSize - p);
        ctx.lineTo(tl.x + m.cellSize - p, tl.y + m.cellSize - p);
        ctx.lineTo(tl.x + m.cellSize - p, tl.y + m.cellSize - p - l);
        ctx.stroke();

        if ((x * 7 + y * 13) % 5 === 0) {
          const gw = m.cellSize * 0.32;
          const gh = m.cellSize * 0.22;
          drawRoundedRect(ctx, cx - gw / 2, cy - gh / 2, gw, gh, 3);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.44)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(71, 85, 105, 0.42)';
          ctx.lineWidth = 1.2;
          for (const s of [-0.28, 0, 0.28]) {
            const sx = cx + s * gw;
            ctx.beginPath();
            ctx.moveTo(sx, cy - gh * 0.32);
            ctx.lineTo(sx, cy + gh * 0.32);
            ctx.stroke();
          }
        }
      }
    }
  }
}

export function renderObstaclesAndGarages(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteSheetManager,
  state: GameState,
  m: BoardMetrics
): void {
  for (const obs of state.level.obstacles ?? []) {
    const tl = getCellTopLeft(m, obs.x, obs.y);
    const cx = tl.x + m.cellSize / 2;
    const cy = tl.y + m.cellSize / 2;
    const size = m.cellSize * 0.96;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + m.cellSize * 0.24, m.cellSize * 0.42, m.cellSize * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!sprites.drawSprite(ctx, 'barrier', cx, cy, size, size, 'up')) {
      drawRoundedRect(ctx, tl.x + 4, tl.y + 8, m.cellSize - 8, m.cellSize - 16, 6);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
    }
  }

  for (const g of state.garages) {
    const tl = getCellTopLeft(m, g.x, g.y);
    const cx = tl.x + m.cellSize / 2;
    const cy = tl.y + m.cellSize / 2;
    const size = m.cellSize * 0.98;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.46)';
    drawRoundedRect(ctx, cx - size * 0.36, cy - size * 0.4 + 3, size * 0.72, size * 0.82, 10);
    ctx.fill();

    if (!sprites.drawSprite(ctx, 'garage', cx, cy, size, size, g.direction)) {
      drawRoundedRect(ctx, tl.x + 3, tl.y + 3, m.cellSize - 6, m.cellSize - 6, 8);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
    }

    if (g.queue.length > 0) {
      const { dx, dy } = getDirectionDelta(g.direction);
      const dotX = cx + dx * (m.cellSize * 0.34);
      const dotY = cy + dy * (m.cellSize * 0.34);
      ctx.beginPath();
      ctx.arc(dotX, dotY, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = BIKE_PALETTE[g.queue[0]].fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }

    const { dx, dy } = getDirectionDelta(g.direction);
    const badgeX = cx - dx * (m.cellSize * 0.12);
    const badgeY = cy - dy * (m.cellSize * 0.12);

    if (g.lockedByKey) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      drawRoundedRect(ctx, tl.x + 2, tl.y + 2, m.cellSize - 4, m.cellSize - 4, 8);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#FACC15';
      drawRoundedRect(ctx, badgeX - 11, badgeY - 4, 22, 16, 4);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(badgeX, badgeY - 5, 7, Math.PI, 0);
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(badgeX, badgeY + 4, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 10, 0, Math.PI * 2);
      ctx.fillStyle = g.queue.length > 0 ? '#0F172A' : '#475569';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = g.queue.length > 0 ? '#FACC15' : '#94A3B8';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 12.5px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(g.queue.length), badgeX, badgeY + 0.5);
    }
  }
}

export function renderReserveRow(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteSheetManager,
  state: GameState,
  m: BoardMetrics
): void {
  const reserve = state.reserve ?? [];
  if (reserve.length === 0) return;
  const trayPad = 9;

  drawRoundedRect(ctx, m.reserveX, m.reserveY + 3, m.reserveW, m.reserveH, 14);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.fill();

  const resGrad = ctx.createLinearGradient(0, m.reserveY, 0, m.reserveY + m.reserveH);
  resGrad.addColorStop(0, '#334155');
  resGrad.addColorStop(0.5, '#1E293B');
  resGrad.addColorStop(1, '#0F172A');
  drawRoundedRect(ctx, m.reserveX, m.reserveY, m.reserveW, m.reserveH, 14);
  ctx.fillStyle = resGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#60A5FA';
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    const sx = m.reserveX + trayPad + i * (m.slotSize + m.slotGap);
    const sy = m.reserveY + trayPad;

    drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 9);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.stroke();

    if (i < reserve.length) {
      const dummy: BikeEntity = {
        id: `reserve-${i}`,
        color: reserve[i],
        x: 0,
        y: 0,
        length: 1,
        direction: 'up',
      };
      const size = m.slotSize * 0.92;
      drawBikeWithFallback(ctx, sprites, dummy, sx + m.slotSize / 2, sy + m.slotSize / 2, size, size, 0);
    }
  }
}

export function renderDockTray(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteSheetManager,
  state: GameState,
  m: BoardMetrics,
  matchSeq: MatchSequenceAnim | null,
  flyingBikes: FlyingBikeAnim[],
  slotBounces: Map<number, number>
): void {
  const activeDock = matchSeq ? matchSeq.dockSnapshot : state.dock;
  const capacity = Math.max(state.level.dockCapacity, activeDock.length);
  const occupiedCount = state.dock.length;
  const isDanger = occupiedCount >= capacity - 2;

  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.52)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, m.trayX, m.trayY, m.trayW, m.trayH, 15);
  const trayGrad = ctx.createLinearGradient(0, m.trayY, 0, m.trayY + m.trayH);
  if (isDanger) {
    trayGrad.addColorStop(0, '#991B1B');
    trayGrad.addColorStop(0.5, '#7F1D1D');
    trayGrad.addColorStop(1, '#450A0A');
  } else {
    trayGrad.addColorStop(0, '#475569');
    trayGrad.addColorStop(0.45, '#1E293B');
    trayGrad.addColorStop(1, '#0F172A');
  }
  ctx.fillStyle = trayGrad;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, m.trayX + 1, m.trayY + 1, m.trayW - 2, m.trayH - 2, 14);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = isDanger ? '#FB7185' : '#FACC15';
  ctx.stroke();

  drawRoundedRect(ctx, m.trayX + 8, m.trayY + 2.5, m.trayW - 16, 2.5, 1.5);
  ctx.fillStyle = isDanger ? 'rgba(254, 205, 211, 0.35)' : 'rgba(254, 240, 138, 0.38)';
  ctx.fill();

  const inFlightByColor = new Map<BikeColor, number>();
  for (const fb of flyingBikes) {
    inFlightByColor.set(fb.bike.color, (inFlightByColor.get(fb.bike.color) ?? 0) + 1);
  }

  const hiddenIndices = new Set<number>();
  for (const [color, flyCount] of inFlightByColor.entries()) {
    let remainingToHide = flyCount;
    for (let i = activeDock.length - 1; i >= 0 && remainingToHide > 0; i--) {
      if (activeDock[i] === color) {
        hiddenIndices.add(i);
        remainingToHide--;
      }
    }
  }

  const trayPad = 9;
  for (let i = 0; i < capacity; i++) {
    const sx = m.trayX + trayPad + i * (m.slotSize + m.slotGap);
    const sy = m.trayY + trayPad;

    drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 10);
    const wellGrad = ctx.createLinearGradient(0, sy, 0, sy + m.slotSize);
    wellGrad.addColorStop(0, '#0F172A');
    wellGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = wellGrad;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = isDanger ? 'rgba(251, 113, 133, 0.45)' : 'rgba(148, 163, 184, 0.32)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    drawRoundedRect(ctx, sx + 3, sy + m.slotSize - 8, m.slotSize - 6, 5, 3);
    ctx.fill();

    const color = activeDock[i];
    if (!color || hiddenIndices.has(i)) continue;

    let scaleX = 1;
    let scaleY = 1;

    const bounce = slotBounces.get(i) ?? 0;
    if (bounce > 0) {
      const wave = Math.sin(bounce * Math.PI);
      scaleX = 1 + wave * 0.16;
      scaleY = 1 - wave * 0.12;
    }

    if (
      matchSeq &&
      matchSeq.elapsedMs >= matchSeq.waitFlightMs &&
      i >= matchSeq.matchStartIndex &&
      i < matchSeq.matchStartIndex + 3
    ) {
      const pt = (matchSeq.elapsedMs - matchSeq.waitFlightMs) / matchSeq.popDurationMs;
      const popScale = pt < 0.35 ? 1 + (pt / 0.35) * 0.28 : Math.max(0, 1.28 * (1 - (pt - 0.35) / 0.65));
      scaleX *= popScale;
      scaleY *= popScale;

      drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 10);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fill();
    }

    const iconSize = m.slotSize * 0.92;
    if (scaleX > 0.02 && scaleY > 0.02) {
      const dummyBike: BikeEntity = {
        id: `dock_${i}`,
        color,
        x: 0,
        y: 0,
        length: 1,
        direction: 'up',
      };
      drawBikeWithFallback(
        ctx,
        sprites,
        dummyBike,
        sx + m.slotSize / 2,
        sy + m.slotSize / 2,
        iconSize * scaleX,
        iconSize * scaleY,
        0
      );
    }
  }
}
