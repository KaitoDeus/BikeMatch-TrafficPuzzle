import type { BikeColor } from '../core/types.ts';
import type { SpriteSheetManager } from '../render/spritesheet.ts';

export type TutorialTab = 'basics' | 'rules' | 'boosters' | 'obstacles';

interface DemoParticle {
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

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function drawRounded(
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

function drawSpriteBike(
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

function drawSpriteBarrier(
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

function drawSpriteGarage(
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

function drawPointerHand(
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

function drawBoardFrame(ctx: CanvasRenderingContext2D): void {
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

export class TutorialDemoPlayer {
  private particles: DemoParticle[] = [];
  private burstFired = false;
  private smokeTimer = 0;

  reset(): void {
    this.particles = [];
    this.burstFired = false;
    this.smokeTimer = 0;
  }

  renderFrame(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteSheetManager,
    tab: TutorialTab,
    nowMs: number,
    dtMs: number
  ): void {
    drawBoardFrame(ctx);
    if (tab === 'basics') {
      this.renderBasics(ctx, sprites, nowMs, dtMs);
    } else if (tab === 'rules') {
      this.renderRules(ctx, sprites, nowMs, dtMs);
    } else if (tab === 'boosters') {
      this.renderBoosters(ctx, sprites, nowMs);
    } else {
      this.renderObstacles(ctx, sprites, nowMs, dtMs);
    }
  }

  private renderRules(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteSheetManager,
    nowMs: number,
    dtMs: number
  ): void {
    const loop = nowMs % 8000;
    const phase = Math.floor(loop / 2000);
    const pt = (loop % 2000) / 2000;

    if (phase === 0) {
      // Scenario 1: Last bike clears -> Match 3 -> WIN fireworks!
      if (pt < 0.45) {
        const k = easeOutCubic(pt / 0.45);
        drawSpriteBike(ctx, sprites, 190, 220, 'blue', 36);
        drawSpriteBike(ctx, sprites, 126, 220, 'blue', 36);
        drawSpriteBike(ctx, sprites, 190, 96 + (220 - 96) * k, 'blue', 44 - 8 * k);
      } else {
        if (pt < 0.5) {
          for (let i = 0; i < 12; i++) {
            const ang = (Math.PI * 2 * i) / 12;
            this.particles.push({
              x: 190,
              y: 92,
              vx: Math.cos(ang) * 0.14,
              vy: Math.sin(ang) * 0.14 - 0.03,
              r: 4,
              color: i % 2 === 0 ? '#4ADE80' : '#FACC15',
              life: 0,
              maxLife: 650,
            });
          }
        }
        drawRounded(ctx, 130, 74, 120, 44, 14);
        ctx.fillStyle = '#15803D';
        ctx.fill();
        ctx.strokeStyle = '#4ADE80';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 18px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓ WIN!', 190, 96);
      }
      this.drawParticles(ctx, dtMs);
    } else if (phase === 1) {
      // Scenario 2: Tap blocked bike -> bumps barrier -> Heart drops to 0/3!
      drawSpriteBarrier(ctx, sprites, 190, 128);
      const bump = pt > 0.25 && pt < 0.55 ? Math.sin(((pt - 0.25) / 0.3) * Math.PI * 2) * 8 : 0;
      drawSpriteBike(ctx, sprites, 190, 62 + bump, 'red', 44);
      if (pt < 0.35) {
        drawPointerHand(ctx, 194, 66, pt > 0.18);
      }
      const hearts = pt < 0.4 ? '1/3' : '0/3';
      drawRounded(ctx, 134, 206, 112, 30, 12);
      ctx.fillStyle = pt >= 0.4 ? '#991B1B' : '#1E293B';
      ctx.fill();
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 15px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`♥ ${hearts}`, 190, 221);
    } else if (phase === 2) {
      // Scenario 3: Dock fills completely with no Match 3 -> FULL!
      const colors = ['red', 'blue', 'green', 'purple'] as const;
      colors.forEach((c, idx) => drawSpriteBike(ctx, sprites, 64 + idx * 62, 220, c, 36));
      const k = easeOutCubic(Math.min(1, pt / 0.55));
      drawSpriteBike(ctx, sprites, 190 + (312 - 190) * k, 88 + (220 - 88) * k, 'yellow', 44 - 8 * k);
      if (pt >= 0.55) {
        drawRounded(ctx, 128, 72, 124, 38, 12);
        ctx.fillStyle = '#991B1B';
        ctx.fill();
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 15px Fredoka, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✕ DOCK FULL', 190, 91);
      }
    } else {
      // Scenario 4: Timer counts down 00:02 -> 00:01 -> 00:00!
      drawSpriteBike(ctx, sprites, 118, 96, 'orange', 44);
      drawSpriteBike(ctx, sprites, 262, 96, 'green', 44);
      const sec = pt < 0.33 ? '00:02' : pt < 0.66 ? '00:01' : '00:00';
      const expired = sec === '00:00';
      drawRounded(ctx, 125, 74, 130, 44, 14);
      ctx.fillStyle = expired ? '#991B1B' : '#0F172A';
      ctx.fill();
      ctx.strokeStyle = expired ? '#FCA5A5' : '#FACC15';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 18px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`⏱ ${sec}`, 190, 96);
    }
  }

  private renderBasics(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteSheetManager,
    nowMs: number,
    dtMs: number
  ): void {
    const loop = nowMs % 3800;
    if (loop < dtMs + 20) this.burstFired = false;

    drawSpriteBike(ctx, sprites, 84, 62, 'blue', 44);
    drawSpriteBike(ctx, sprites, 296, 62, 'green', 44);
    drawSpriteBarrier(ctx, sprites, 296, 128);

    let showDockYellows = true;
    let redX = 190;
    let redY = 128;
    let redInDock = false;
    let yellowX = 190;
    let yellowY = 56;
    let yellowInDock = false;
    let activeTrail: { x: number; y: number } | null = null;

    if (loop >= 450 && loop < 1200) {
      const t = easeOutCubic((loop - 450) / 750);
      redX = 190 + (250 - 190) * t;
      redY = 128 + (220 - 128) * t;
      activeTrail = { x: redX, y: redY };
    } else if (loop >= 1200) {
      redInDock = true;
    }

    if (loop >= 1550 && loop < 2350) {
      const t = easeOutCubic((loop - 1550) / 800);
      yellowX = 190 + (188 - 190) * t;
      yellowY = 56 + (220 - 56) * t;
      activeTrail = { x: yellowX, y: yellowY };
    } else if (loop >= 2350) {
      yellowInDock = true;
      showDockYellows = false;
      if (!this.burstFired) {
        this.burstFired = true;
        for (const bx of [64, 126, 188]) {
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
            this.particles.push({
              x: bx,
              y: 220,
              vx: Math.cos(ang) * 0.12,
              vy: Math.sin(ang) * 0.12 - 0.04,
              r: 4,
              color: i % 2 === 0 ? '#FACC15' : '#FFFFFF',
              life: 0,
              maxLife: 520,
            });
          }
        }
      }
    }

    this.smokeTimer += dtMs;
    if (activeTrail && this.smokeTimer >= 34) {
      this.smokeTimer = 0;
      this.particles.push({
        x: activeTrail.x + 10,
        y: activeTrail.y - 10,
        vx: 0.015,
        vy: -0.04,
        r: 4.5,
        color: '#E2E8F0',
        life: 0,
        maxLife: 320,
      });
    }

    if (showDockYellows) {
      drawSpriteBike(ctx, sprites, 64, 220, 'yellow', 36);
      drawSpriteBike(ctx, sprites, 126, 220, 'yellow', 36);
    }
    if (redInDock) drawSpriteBike(ctx, sprites, 250, 220, 'red', 36);
    if (!redInDock) drawSpriteBike(ctx, sprites, redX, redY, 'red', 44);
    if (!yellowInDock) drawSpriteBike(ctx, sprites, yellowX, yellowY, 'yellow', 44);

    this.drawParticles(ctx, dtMs);

    if (loop < 500) {
      drawPointerHand(ctx, 194, 132, loop > 280 && loop < 440);
    } else if (loop >= 1150 && loop < 1600) {
      drawPointerHand(ctx, 194, 60, loop > 1380 && loop < 1540);
    }
  }

  private renderBoosters(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteSheetManager,
    nowMs: number
  ): void {
    const phase = Math.floor((nowMs % 6400) / 1600);
    const t = easeOutCubic((nowMs % 1600) / 1600);

    const titles = ['UNDO (Z)', 'SHUFFLE (S)', 'PARK 3 (P)', 'MAGNET (G)'];
    drawRounded(ctx, 118, 22, 144, 24, 12);
    ctx.fillStyle = '#0284C7';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 12px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titles[phase], 190, 34);

    if (phase === 0) {
      const y = 220 + (104 - 220) * t;
      drawSpriteBike(ctx, sprites, 190, y, 'blue', 46);
    } else if (phase === 1) {
      const c1: BikeColor = t < 0.5 ? 'red' : 'green';
      const c2: BikeColor = t < 0.5 ? 'blue' : 'yellow';
      const c3: BikeColor = t < 0.5 ? 'green' : 'purple';
      drawSpriteBike(ctx, sprites, 100, 108, c1, 46);
      drawSpriteBike(ctx, sprites, 190, 108, c2, 46);
      drawSpriteBike(ctx, sprites, 280, 108, c3, 46);
    } else if (phase === 2) {
      drawRounded(ctx, 98, 72, 184, 48, 10);
      ctx.fillStyle = '#DBEAFE';
      ctx.fill();
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 2;
      ctx.stroke();
      const y = 220 + (96 - 220) * t;
      drawSpriteBike(ctx, sprites, 132, y, 'red', 38);
      drawSpriteBike(ctx, sprites, 190, y, 'blue', 38);
      drawSpriteBike(ctx, sprites, 248, y, 'yellow', 38);
    } else {
      const spread = 90 * (1 - t);
      const alpha = t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      drawSpriteBike(ctx, sprites, 190 - spread, 108, 'purple', 46);
      drawSpriteBike(ctx, sprites, 190, 108, 'purple', 46);
      drawSpriteBike(ctx, sprites, 190 + spread, 108, 'purple', 46);
      ctx.globalAlpha = 1;
    }
  }

  private renderObstacles(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteSheetManager,
    nowMs: number,
    dtMs: number
  ): void {
    const loop = nowMs % 3800;
    drawSpriteGarage(ctx, sprites, 96, 56, loop < 1500 ? 2 : 1, '#22C55E');
    let gx = 96;
    let gy = 122;
    let greenSize = 42;
    if (loop < 1000) {
      gy = 56 + easeOutCubic(loop / 1000) * 66;
    } else if (loop >= 1350 && loop < 2200) {
      const t = easeOutCubic((loop - 1350) / 850);
      gx = 96 + (126 - 96) * t;
      gy = 122 + (220 - 122) * t;
      greenSize = 42 - 6 * t;
      this.smokeTimer += dtMs;
      if (this.smokeTimer >= 36) {
        this.smokeTimer = 0;
        this.particles.push({
          x: gx + 8,
          y: gy - 10,
          vx: 0.015,
          vy: -0.04,
          r: 4,
          color: '#E2E8F0',
          life: 0,
          maxLife: 300,
        });
      }
    } else if (loop >= 2200) {
      gx = 126;
      gy = 220;
      greenSize = 36;
    }
    drawSpriteBike(ctx, sprites, gx, gy, 'green', greenSize);
    if (loop >= 1000 && loop < 1380) {
      drawPointerHand(ctx, 100, 126, loop > 1150 && loop < 1320);
    }

    drawSpriteBarrier(ctx, sprites, 276, 132);
    let px = 276;
    let py = 62;
    if (loop >= 1400 && loop < 2600) {
      const t = easeOutCubic((loop - 1400) / 1200);
      if (t < 0.45) {
        px = 276 - (t / 0.45) * 76;
      } else {
        px = 200;
        py = 62 + ((t - 0.45) / 0.55) * 158;
      }
      drawSpriteBike(ctx, sprites, px, py, 'purple', 42);
    } else if (loop < 1400) {
      drawSpriteBike(ctx, sprites, px, py, 'purple', 42);
    } else {
      drawSpriteBike(ctx, sprites, 188, 220, 'purple', 36);
    }

    this.drawParticles(ctx, dtMs);
  }

  private drawParticles(ctx: CanvasRenderingContext2D, dtMs: number): void {
    for (const p of this.particles) {
      p.life += dtMs;
      p.x += p.vx * dtMs;
      p.y += p.vy * dtMs;
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
  }
}
