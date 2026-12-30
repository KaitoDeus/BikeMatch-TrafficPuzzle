import type { BikeColor, BikeEntity, Direction } from '../core/types.ts';

export const DEFAULT_WIDTH = 620;
export const DEFAULT_HEIGHT = 600;

// Isometric bike SVGs face South/Down (angle 0) so board, reserve, flight, and dock align.
export const DIR_ANGLE: Record<Direction, number> = {
  down: 0,
  up: 0,
  right: -0.22,
  left: 0.22,
};

export interface BoardMetrics {
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  cellSize: number;
  gap: number;
  pad: number;
  trayX: number;
  trayY: number;
  trayW: number;
  trayH: number;
  reserveX: number;
  reserveY: number;
  reserveW: number;
  reserveH: number;
  slotSize: number;
  slotGap: number;
  trayPad: number;
}

export interface FlyingBikeAnim {
  bike: BikeEntity;
  startX: number;
  startY: number;
  exitX: number;
  exitY: number;
  exitWaypoints?: Array<{ x: number; y: number }>;
  targetX: number;
  targetY: number;
  startAngle: number;
  startW: number;
  startH: number;
  endSize: number;
  targetSlot: number;
  elapsedMs: number;
  exitDurationMs: number;
  flyDurationMs: number;
  smokeTimerMs: number;
  landed: boolean;
  triggersMatch: boolean;
}

export interface MatchSequenceAnim {
  dockSnapshot: BikeColor[];
  matchStartIndex: number;
  color: BikeColor;
  elapsedMs: number;
  waitFlightMs: number;
  popDurationMs: number;
  burstDone: boolean;
}

export interface SpawnSlideAnim {
  bikeId: string;
  fromX: number;
  fromY: number;
  elapsedMs: number;
  durationMs: number;
}

export interface BlockedBumpAnim {
  bikeId: string;
  dx: number;
  dy: number;
  blockerCell?: { x: number; y: number };
  elapsedMs: number;
  durationMs: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  elapsedMs: number;
  lifeMs: number;
}

export interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  elapsedMs: number;
  lifeMs: number;
}

export function easeOutCubic(t: number): number {
  const inv = 1 - Math.min(1, Math.max(0, t));
  return 1 - inv * inv * inv;
}

export function easeInQuad(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c;
}

export function easeOutBack(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

export function getCellTopLeft(m: BoardMetrics, col: number, row: number): { x: number; y: number } {
  return {
    x: m.boardX + m.pad + col * (m.cellSize + m.gap),
    y: m.boardY + m.pad + row * (m.cellSize + m.gap),
  };
}

export function getDockSlotCenter(m: BoardMetrics, slotIdx: number): { x: number; y: number } {
  return {
    x: m.trayX + m.trayPad + slotIdx * (m.slotSize + m.slotGap) + m.slotSize / 2,
    y: m.trayY + m.trayPad + m.slotSize / 2,
  };
}
