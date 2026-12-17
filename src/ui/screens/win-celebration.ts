import type { BikeColor } from '../../core/types.ts';

export interface WinCelebrationOptions {
  levelNumber: number;
  moves: number;
  durationMs?: number;
  onComplete: () => void;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
}

const PALETTE = ['#FACC15', '#38BDF8', '#F43F5E', '#4ADE80', '#A855F7', '#FB923C'];
const PARADE_SPECS: { color: BikeColor; body: string; trim: string }[] = [
  { color: 'red', body: '#ef4444', trim: '#fecaca' },
  { color: 'blue', body: '#38bdf8', trim: '#bae6fd' },
  { color: 'green', body: '#22c55e', trim: '#bbf7d0' },
  { color: 'yellow', body: '#facc15', trim: '#fef08a' },
  { color: 'purple', body: '#a855f7', trim: '#e9d5ff' },
  { color: 'orange', body: '#fb923c', trim: '#fed7aa' },
];

function renderInlineParadeBike(body: string, trim: string): string {
  return `
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <ellipse cx="18" cy="30" rx="11" ry="3.2" fill="rgba(15,23,42,0.55)" />
      <circle cx="11" cy="24" r="4.5" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5" />
      <circle cx="25" cy="24" r="4.5" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5" />
      <path d="M9 22c1.5-5 4.5-7 9-7h4l3 7H9z" fill="${body}" stroke="#0f172a" stroke-width="1.6" stroke-linejoin="round" />
      <path d="M21 15l2.5-5.5h3.5" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="25.5" cy="14" r="2.2" fill="#fef08a" />
      <rect x="12" y="13" width="7" height="3" rx="1.5" fill="#1e293b" />
      <path d="M12.5 18.5h8" stroke="${trim}" stroke-width="1.8" stroke-linecap="round" />
    </svg>
  `;
}

let activeCleanup: (() => void) | null = null;

export function cancelWinCelebration(): void {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

export function showWinCelebration(options: WinCelebrationOptions): void {
  cancelWinCelebration();

  const durationMs = options.durationMs ?? 2000;
  const overlay = document.createElement('div');
  overlay.id = 'win-celebration-overlay';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');

  const paradeMarkup = PARADE_SPECS.map(
    (spec, idx) =>
      `<span class="win-parade-bike" style="--bike-idx:${idx};">${renderInlineParadeBike(spec.body, spec.trim)}</span>`
  ).join('');

  overlay.innerHTML = `
    <canvas class="win-fireworks-canvas" aria-hidden="true"></canvas>
    <div class="win-celebration-stage">
      <div class="win-sunburst" aria-hidden="true"></div>
      <div class="win-badge-card">
        <div class="win-bike-parade" aria-hidden="true">${paradeMarkup}</div>
        <h2 class="win-match-title">BIKE MATCH!</h2>
        <p class="win-match-subtitle">LEVEL ${options.levelNumber} · ALL BIKES MATCHED!</p>
        <div class="win-match-meta">${options.moves} moves · Preparing your reward…</div>
        <div class="win-progress-track" aria-hidden="true">
          <div class="win-progress-fill" style="transition-duration:${durationMs}ms;"></div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const canvas = overlay.querySelector('.win-fireworks-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const rockets: FireworkRocket[] = [];
  const particles: FireworkParticle[] = [];

  let width = window.innerWidth;
  let height = window.innerHeight;

  const resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const burstAt = (x: number, y: number, color: string): void => {
    const count = 42;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
      const speed = 1.8 + Math.random() * 4.4;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        size: 2.4 + Math.random() * 2.8,
        color: i % 4 === 0 ? '#FFFFFF' : color,
        alpha: 1,
        decay: 0.013 + Math.random() * 0.01,
      });
    }
  };

  const launchRocket = (): void => {
    const x = width * (0.14 + Math.random() * 0.72);
    const targetY = height * (0.14 + Math.random() * 0.36);
    const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    rockets.push({
      x,
      y: height * 0.92,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -(8.5 + Math.random() * 3.5),
      targetY,
      color,
    });
  };

  // Immediate celebratory bursts + continuous waves across 5s
  burstAt(width * 0.25, height * 0.25, '#FACC15');
  burstAt(width * 0.75, height * 0.22, '#38BDF8');
  burstAt(width * 0.5, height * 0.18, '#F43F5E');
  launchRocket();

  const launchInterval = window.setInterval(() => {
    launchRocket();
    if (Math.random() > 0.45) launchRocket();
  }, 380);

  let rafId = 0;
  const tick = (): void => {
    if (ctx) {
      ctx.clearRect(0, 0, width, height);

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.12;

        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = r.color;
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= 0) {
          burstAt(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.075;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    rafId = window.requestAnimationFrame(tick);
  };
  rafId = window.requestAnimationFrame(tick);

  requestAnimationFrame(() => {
    overlay.classList.add('is-visible');
    const fill = overlay.querySelector('.win-progress-fill') as HTMLElement | null;
    if (fill) fill.style.width = '100%';
  });

  const completeTimer = window.setTimeout(() => {
    const done = options.onComplete;
    cancelWinCelebration();
    done();
  }, durationMs);

  activeCleanup = () => {
    window.clearTimeout(completeTimer);
    window.clearInterval(launchInterval);
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    overlay.remove();
  };
}
