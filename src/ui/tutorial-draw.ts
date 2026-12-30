import type { BikeColor } from '../core/types.ts';
import type { SpriteSheetManager } from '../render/spritesheet.ts';

export interface DemoParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

export const DEMO_W = 380;
export const DEMO_H = 260;

export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

export function drawRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawSpriteBike(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteSheetManager,
  cx: number,
  cy: number,
  color: BikeColor,
  size = 44
): void {
  if (!sprites.drawSpriteAngle(ctx, `bike-1-${color}`, cx, cy, size, size, 0)) {
    drawRounded(ctx, cx - size * 0.3, cy - size * 0.3, size * 0.6, size * 0.6, 8);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

export function drawSpriteBarrier(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteSheetManager,
  cx: number,
  cy: number
): void {
  if (!sprites.drawSpriteAngle(ctx, 'barrier', cx, cy, 44, 44, 0)) {
    drawRounded(ctx, cx - 20, cy - 16, 40, 32, 7);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
  }
}

export function drawSpriteGarage(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteSheetManager,
  cx: number,
  cy: number,
  count: number,
  nextColorHex: string
): void {
  if (!sprites.drawSpriteAngle(ctx, 'garage', cx, cy, 46, 46, Math.PI)) {
    drawRounded(ctx, cx - 22, cy - 18, 44, 36, 9);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
  }
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 10px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(count), cx, cy - 1.5);

  ctx.fillStyle = nextColorHex;
  ctx.beginPath();
  ctx.arc(cx, cy + 16, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

export function drawPointerHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pressed: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const s = pressed ? 0.86 : 1;
  ctx.scale(s, s);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(6, 18);
  ctx.lineTo(10, 14);
  ctx.lineTo(16, 21);
  ctx.lineTo(19, 18);
  ctx.lineTo(13, 11);
  ctx.lineTo(18, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawBoardFrame(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, DEMO_W, DEMO_H);
  const bg = ctx.createLinearGradient(0, 0, 0, DEMO_H);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(1, '#1E293B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, DEMO_W, DEMO_H);

  drawRounded(ctx, 24, 12, 332, 166, 14);
  ctx.fillStyle = '#2C323B';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.stroke();

  drawRounded(ctx, 20, 192, 340, 56, 12);
  const trayGrad = ctx.createLinearGradient(0, 192, 0, 248);
  trayGrad.addColorStop(0, '#334155');
  trayGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = trayGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();

  for (let i = 0; i < 5; i++) {
    const sx = 40 + i * 62;
    drawRounded(ctx, sx, 200, 48, 40, 8);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.stroke();
  }
}
