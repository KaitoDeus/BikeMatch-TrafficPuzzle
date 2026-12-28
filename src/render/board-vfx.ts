import type { BikeEntity } from '../core/types.ts';
import { BIKE_PALETTE } from '../ui/design-tokens.ts';
import type { SpriteSheetManager } from './spritesheet.ts';
import {
  drawRoundedRect,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  lerpAngle,
  type FloatingLabel,
  type FlyingBikeAnim,
  type Particle,
} from './board-types.ts';

export function spawnExhaustPuff(
  particles: Particle[],
  bx: number,
  by: number,
  dx: number,
  dy: number,
  count: number
): void {
  const colors = ['#F1F5F9', '#E2E8F0', '#CBD5E1'];
  for (let i = 0; i < count; i++) {
    const ox = bx + 11 - dx * 8 + (Math.random() - 0.5) * 7;
    const oy = by - 14 - dy * 10 + (Math.random() - 0.5) * 6;
    particles.push({
      x: ox,
      y: oy,
      vx: 0.015 + (Math.random() - 0.5) * 0.03 - dx * 0.03,
      vy: -0.045 - Math.random() * 0.03 - dy * 0.025,
      size: 4.5 + Math.random() * 4,
      color: colors[i % colors.length],
      elapsedMs: 0,
      lifeMs: 280 + Math.random() * 140,
    });
  }
}

export function getFlyingBikePose(fb: FlyingBikeAnim): {
  x: number;
  y: number;
  angle: number;
  w: number;
  h: number;
} {
  if (fb.elapsedMs <= fb.exitDurationMs) {
    const t = easeInQuad(fb.elapsedMs / fb.exitDurationMs);
    if (fb.exitWaypoints && fb.exitWaypoints.length >= 2) {
      const segs = fb.exitWaypoints.length - 1;
      const scaled = t * segs;
      const idx = Math.min(segs - 1, Math.floor(scaled));
      const localT = scaled - idx;
      const a = fb.exitWaypoints[idx];
      const b = fb.exitWaypoints[idx + 1];
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
        angle: fb.startAngle,
        w: fb.startW,
        h: fb.startH,
      };
    }
    return {
      x: fb.startX + (fb.exitX - fb.startX) * t,
      y: fb.startY + (fb.exitY - fb.startY) * t,
      angle: fb.startAngle,
      w: fb.startW,
      h: fb.startH,
    };
  }

  const rawT = (fb.elapsedMs - fb.exitDurationMs) / fb.flyDurationMs;
  const t = easeOutCubic(rawT);
  const ctrlX = (fb.exitX + fb.targetX) / 2;
  const ctrlY = Math.min(fb.exitY, fb.targetY) - 42;
  const inv = 1 - t;
  const x = inv * inv * fb.exitX + 2 * inv * t * ctrlX + t * t * fb.targetX;
  const y = inv * inv * fb.exitY + 2 * inv * t * ctrlY + t * t * fb.targetY;

  const lean = Math.atan2(fb.targetX - fb.exitX, Math.max(140, fb.targetY - fb.exitY)) * 0.25;
  const angle = lerpAngle(fb.startAngle, lean * (1 - t), t);
  const lift = 1 + Math.sin(Math.min(1, rawT) * Math.PI) * 0.12;
  return {
    x,
    y,
    angle,
    w: (fb.startW + (fb.endSize - fb.startW) * t) * lift,
    h: (fb.startH + (fb.endSize - fb.startH) * t) * lift,
  };
}

export function drawBikeWithFallback(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteSheetManager,
  bike: BikeEntity,
  cx: number,
  cy: number,
  localW: number,
  localH: number,
  angleRad: number
): void {
  const key = `bike-${bike.length}-${bike.color}`;
  if (sprites.drawSpriteAngle(ctx, key, cx, cy, localW, localH, angleRad)) {
    return;
  }

  const pal = BIKE_PALETTE[bike.color];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  drawRoundedRect(ctx, -localW * 0.36, -localH * 0.42, localW * 0.72, localH * 0.84, 9);
  ctx.fillStyle = pal.fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = pal.stroke;
  ctx.stroke();

  ctx.fillStyle = pal.arrowFill;
  ctx.beginPath();
  ctx.moveTo(0, -localH * 0.26);
  ctx.lineTo(6, -localH * 0.12);
  ctx.lineTo(-6, -localH * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderParticlesAndLabels(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  labels: FloatingLabel[]
): void {
  for (const p of particles) {
    const alpha = Math.max(0, 1 - p.elapsedMs / p.lifeMs);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const lb of labels) {
    const t = lb.elapsedMs / lb.lifeMs;
    const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
    const scale = t < 0.25 ? easeOutBack(t / 0.25) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(lb.x, lb.y);
    ctx.scale(scale, scale);

    drawRoundedRect(ctx, -46, -13, 92, 26, 13);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 12.5px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lb.text, 0, 0.5);
    ctx.restore();
  }
}

export function queueWinFireworks(
  viewW: number,
  viewH: number,
  isPaused: () => boolean,
  particles: Particle[]
): void {
  const palette = ['#FACC15', '#38BDF8', '#F43F5E', '#4ADE80', '#A855F7', '#FB923C'];
  const spots = [
    { x: viewW * 0.24, y: viewH * 0.24, delay: 0 },
    { x: viewW * 0.76, y: viewH * 0.22, delay: 140 },
    { x: viewW * 0.5, y: viewH * 0.18, delay: 260 },
    { x: viewW * 0.34, y: viewH * 0.38, delay: 420 },
    { x: viewW * 0.68, y: viewH * 0.36, delay: 560 },
  ];
  for (const s of spots) {
    window.setTimeout(() => {
      if (isPaused()) return;
      const baseColor = palette[Math.floor(Math.random() * palette.length)];
      const count = 26;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 0.08 + Math.random() * 0.19;
        particles.push({
          x: s.x,
          y: s.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.06,
          size: 3 + Math.random() * 3.5,
          color: i % 3 === 0 ? '#FFFFFF' : baseColor,
          elapsedMs: 0,
          lifeMs: 850 + Math.random() * 380,
        });
      }
    }, s.delay);
  }
}
