import type {
  BikeColor,
  BikeEntity,
  Direction,
  GameState,
  MagnetOutcome,
  TapOutcome,
} from '../core/types.ts';
import { canBikeExit, getDirectionDelta } from '../core/engine.ts';
import { BIKE_PALETTE } from '../ui/design-tokens.ts';
import type { SpriteSheetManager } from './spritesheet.ts';
import type { SoundEffects } from '../audio/sfx.ts';
import { drawThemeParkBackdrop, preloadThemeImages } from './theme-backdrop.ts';

const DEFAULT_WIDTH = 620;
const DEFAULT_HEIGHT = 600;

const DIR_ANGLE: Record<Direction, number> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};

interface BoardMetrics {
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
}

interface FlyingBikeAnim {
  bike: BikeEntity;
  startX: number;
  startY: number;
  exitX: number;
  exitY: number;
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
  landed: boolean;
  triggersMatch: boolean;
}

interface MatchSequenceAnim {
  dockSnapshot: BikeColor[];
  matchStartIndex: number;
  color: BikeColor;
  elapsedMs: number;
  waitFlightMs: number;
  popDurationMs: number;
  burstDone: boolean;
}

interface SpawnSlideAnim {
  bikeId: string;
  fromX: number;
  fromY: number;
  elapsedMs: number;
  durationMs: number;
}

interface BlockedBumpAnim {
  bikeId: string;
  dx: number;
  dy: number;
  blockerCell?: { x: number; y: number };
  elapsedMs: number;
  durationMs: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  elapsedMs: number;
  lifeMs: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  elapsedMs: number;
  lifeMs: number;
}

function easeOutCubic(t: number): number {
  const inv = 1 - Math.min(1, Math.max(0, t));
  return 1 - inv * inv * inv;
}

function easeInQuad(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c;
}

function easeOutBack(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function drawRoundedRect(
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

export class GameCanvasView {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: SpriteSheetManager;
  private sfx: SoundEffects;

  private state: GameState | null = null;
  private hoveredBikeId: string | null = null;
  private hintBikeId: string | null = null;
  private equippedSkin: BikeColor = 'blue';
  private themeImages: Map<string, HTMLImageElement>;

  private flyingBikes: FlyingBikeAnim[] = [];
  private matchSeq: MatchSequenceAnim | null = null;
  private spawnSlides: SpawnSlideAnim[] = [];
  private blockedBump: BlockedBumpAnim | null = null;
  private slotBounces = new Map<number, number>();
  private particles: Particle[] = [];
  private labels: FloatingLabel[] = [];

  private viewW = DEFAULT_WIDTH;
  private viewH = DEFAULT_HEIGHT;
  private resizeObserver: ResizeObserver | null = null;

  private trauma = 0;
  private clockMs = 0;
  private lastFrameMs = performance.now();
  private rafId = 0;
  private paused = false;
  private started = false;
  private cachedRoadGrad: CanvasGradient | null = null;
  private cachedRoadKey = '';

  constructor(canvas: HTMLCanvasElement, sprites: SpriteSheetManager, sfx: SoundEffects) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.sprites = sprites;
    this.sfx = sfx;
    this.themeImages = preloadThemeImages();
    this.refreshSize();
    window.addEventListener('resize', () => this.refreshSize());
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.refreshSize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private tick = (now: number): void => {
    if (this.paused) return;
    const dt = Math.min(48, Math.max(0, now - this.lastFrameMs));
    this.lastFrameMs = now;
    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.tick);
  };

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    } else if (this.started) {
      this.lastFrameMs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  start(): void {
    this.started = true;
    this.lastFrameMs = performance.now();
    if (!this.paused) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
  }

  refreshSize(): void {
    const parent = this.canvas.parentElement;
    if (parent) {
      const rect = parent.getBoundingClientRect();
      if (rect.width >= 240 && rect.height >= 280) {
        this.viewW = Math.floor(rect.width);
        this.viewH = Math.floor(rect.height);
      }
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.viewW * dpr;
    this.canvas.height = this.viewH * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private computeMetrics(state: GameState): BoardMetrics {
    const { cols, rows } = state.level;
    const dockCapacity = Math.max(state.level.dockCapacity, state.dock.length);
    const slotGap = 6;
    const trayPad = 9;
    const maxTrayW = Math.min(this.viewW - 12, 640);
    const rawSlot = Math.floor(
      (maxTrayW - trayPad * 2 - slotGap * (dockCapacity - 1)) / dockCapacity
    );
    const slotSize = Math.max(40, Math.min(78, rawSlot));
    const trayW = trayPad * 2 + dockCapacity * slotSize + (dockCapacity - 1) * slotGap;
    const trayH = slotSize + trayPad * 2;
    const hasReserve = (state.reserve?.length ?? 0) > 0;
    const reserveCols = 3;
    const reserveW = trayPad * 2 + reserveCols * slotSize + (reserveCols - 1) * slotGap;
    const reserveH = trayH;
    const trayX = Math.floor((this.viewW - trayW) / 2);
    // Reserve row sits BELOW the main dock and left-aligned when active; hidden when empty
    const trayY = hasReserve
      ? Math.max(200, this.viewH - trayH - reserveH - 18)
      : Math.max(240, this.viewH - trayH - 10);

    const reserveX = trayX;
    const reserveY = trayY + trayH + 8;

    const availBoardH = Math.max(200, trayY - 22);
    const availBoardW = Math.max(220, this.viewW - 14);
    const maxBoardArea = Math.min(availBoardW, availBoardH, 620);

    const pad = 12;
    const gap = cols >= 6 ? 6 : 7;
    const maxGridDim = Math.max(cols, rows);
    const cellSize = Math.max(
      34,
      Math.floor((maxBoardArea - pad * 2 - gap * (maxGridDim - 1)) / maxGridDim)
    );

    const boardW = pad * 2 + cols * cellSize + (cols - 1) * gap;
    const boardH = pad * 2 + rows * cellSize + (rows - 1) * gap;
    const boardX = Math.floor((this.viewW - boardW) / 2);
    const topSpace = trayY - 14;
    const boardY = Math.max(12, Math.floor((topSpace - boardH) / 2));

    return {
      boardX,
      boardY,
      boardW,
      boardH,
      cellSize,
      gap,
      pad,
      trayX,
      trayY,
      trayW,
      trayH,
      reserveX,
      reserveY,
      reserveW,
      reserveH,
      slotSize,
      slotGap,
    };
  }

  private getCellTopLeft(m: BoardMetrics, col: number, row: number): { x: number; y: number } {
    return {
      x: m.boardX + m.pad + col * (m.cellSize + m.gap),
      y: m.boardY + m.pad + row * (m.cellSize + m.gap),
    };
  }

  private getBikeWorldCenter(m: BoardMetrics, bike: BikeEntity): { cx: number; cy: number } {
    const tl = this.getCellTopLeft(m, bike.x, bike.y);
    const isHoriz = bike.direction === 'left' || bike.direction === 'right';
    const spanW = isHoriz ? bike.length * m.cellSize + (bike.length - 1) * m.gap : m.cellSize;
    const spanH = isHoriz ? m.cellSize : bike.length * m.cellSize + (bike.length - 1) * m.gap;
    return {
      cx: tl.x + spanW / 2,
      cy: tl.y + spanH / 2,
    };
  }

  private getDockSlotCenter(m: BoardMetrics, slotIdx: number): { x: number; y: number } {
    const trayPad = 9;
    const x = m.trayX + trayPad + slotIdx * (m.slotSize + m.slotGap) + m.slotSize / 2;
    const y = m.trayY + trayPad + m.slotSize / 2;
    return { x, y };
  }

  setState(state: GameState, resetAnims = false): void {
    this.state = state;
    this.hintBikeId = null;
    if (resetAnims) {
      this.flyingBikes = [];
      this.matchSeq = null;
      this.spawnSlides = [];
      this.blockedBump = null;
      this.slotBounces.clear();
      this.particles = [];
      this.labels = [];
      this.trauma = 0;
    }
  }

  setHoveredBike(bikeId: string | null): void {
    this.hoveredBikeId = bikeId;
  }

  setHintBike(bikeId: string | null): void {
    this.hintBikeId = bikeId;
  }

  isInputLocked(): boolean {
    return false;
  }

  /**
   * Maps a client pointer event to the tapped bike ID (with a 6px forgiving touch margin).
   */
  hitTestBike(clientX: number, clientY: number): string | null {
    if (!this.state) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const lx = ((clientX - rect.left) / rect.width) * this.viewW;
    const ly = ((clientY - rect.top) / rect.height) * this.viewH;
    const m = this.computeMetrics(this.state);

    for (const margin of [0, 6]) {
      for (const bike of this.state.bikes) {
        const tl = this.getCellTopLeft(m, bike.x, bike.y);
        const isHoriz = bike.direction === 'left' || bike.direction === 'right';
        const w = isHoriz ? bike.length * m.cellSize + (bike.length - 1) * m.gap : m.cellSize;
        const h = isHoriz ? m.cellSize : bike.length * m.cellSize + (bike.length - 1) * m.gap;
        if (
          lx >= tl.x - margin &&
          lx <= tl.x + w + margin &&
          ly >= tl.y - margin &&
          ly <= tl.y + h + margin
        ) {
          return bike.id;
        }
      }
    }
    return null;
  }

  /**
   * Maps a client pointer event to a tapped slot index (0..2) in the 3-slot Reserve Row.
   */
  hitTestReserveSlot(clientX: number, clientY: number): number | null {
    if (!this.state) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const lx = ((clientX - rect.left) / rect.width) * this.viewW;
    const ly = ((clientY - rect.top) / rect.height) * this.viewH;
    const m = this.computeMetrics(this.state);
    const trayPad = 9;
    const reserve = this.state.reserve ?? [];

    for (let i = 0; i < reserve.length; i++) {
      const sx = m.reserveX + trayPad + i * (m.slotSize + m.slotGap);
      const sy = m.reserveY + trayPad;
      if (lx >= sx && lx <= sx + m.slotSize && ly >= sy && ly <= sy + m.slotSize) {
        return i;
      }
    }
    return null;
  }

  /**
   * Triggers visual & audio feedback when a valid move resolves.
   */
  animateTapOutcome(outcome: TapOutcome): void {
    // Flush any in-progress Match-3 visual immediately so rapid taps never wait or glitch
    if (this.matchSeq && this.state) {
      if (!this.matchSeq.burstDone) {
        const mPrev = this.computeMetrics(this.state);
        this.spawnMatchExplosion(mPrev, this.matchSeq.matchStartIndex, this.matchSeq.color);
      }
      this.matchSeq = null;
    }

    const prevState = this.state ?? outcome.nextState;
    const m = this.computeMetrics(prevState);

    const { cx, cy } = this.getBikeWorldCenter(m, outcome.tappedBike);
    const { dx, dy } = getDirectionDelta(outcome.tappedBike.direction);

    // Compute road exit point just outside the board curb along its facing direction
    let exitX = cx;
    let exitY = cy;
    const marginOut = m.cellSize * 0.65;
    if (dx < 0) exitX = m.boardX - marginOut;
    if (dx > 0) exitX = m.boardX + m.boardW + marginOut;
    if (dy < 0) exitY = m.boardY - marginOut;
    if (dy > 0) exitY = m.boardY + m.boardH + marginOut;

    const distToEdge = Math.hypot(exitX - cx, exitY - cy);
    const exitDurationMs = Math.min(165, Math.max(85, distToEdge * 0.62));
    const flyDurationMs = 185;

    const slotCenter = this.getDockSlotCenter(m, outcome.insertIndex);
    const startH =
      outcome.tappedBike.length === 2
        ? m.cellSize * 2 + m.gap - 6
        : m.cellSize * 0.88;

    this.flyingBikes.push({
      bike: outcome.tappedBike,
      startX: cx,
      startY: cy,
      exitX,
      exitY,
      targetX: slotCenter.x,
      targetY: slotCenter.y,
      startAngle: DIR_ANGLE[outcome.tappedBike.direction],
      startW: m.cellSize * 0.88,
      startH,
      endSize: m.slotSize * 0.82,
      targetSlot: outcome.insertIndex,
      elapsedMs: 0,
      exitDurationMs,
      flyDurationMs,
      landed: false,
      triggersMatch: Boolean(outcome.matched),
    });

    // Exhaust dust puffs behind departing bike
    for (let i = 0; i < 5; i++) {
      const spread = (Math.random() - 0.5) * 14;
      this.particles.push({
        x: cx - dx * 12 + (dy !== 0 ? spread : 0),
        y: cy - dy * 12 + (dx !== 0 ? spread : 0),
        vx: -dx * (0.04 + Math.random() * 0.05) + (Math.random() - 0.5) * 0.04,
        vy: -dy * (0.04 + Math.random() * 0.05) + (Math.random() - 0.5) * 0.04,
        size: 4 + Math.random() * 3,
        color: '#CBD5E1',
        elapsedMs: 0,
        lifeMs: 240 + Math.random() * 100,
      });
    }

    this.sfx.playExit();

    // Garage spawn slide-out animations
    for (const sp of outcome.spawnedBikes) {
      this.spawnSlides.push({
        bikeId: sp.bike.id,
        fromX: sp.fromX,
        fromY: sp.fromY,
        elapsedMs: 0,
        durationMs: 220,
      });
      this.sfx.playGarageSpawn();
    }

    // Match-3 sequence holds dockBeforeMatch until the 3rd bike touches down, then pops all 3!
    if (outcome.matched) {
      this.matchSeq = {
        dockSnapshot: [...outcome.dockBeforeMatch],
        matchStartIndex: outcome.matched.startIndex,
        color: outcome.matched.color,
        elapsedMs: 0,
        waitFlightMs: exitDurationMs + flyDurationMs,
        popDurationMs: 210,
        burstDone: false,
      };
    }

    this.state = outcome.nextState;
    this.hintBikeId = null;
    this.blockedBump = null;
  }

  /**
   * Triggers bump + trauma shake + blocker highlight when tapping an obstructed bike.
   */
  animateBlockedTap(bike: BikeEntity, blockerCell?: { x: number; y: number }): void {
    const { dx, dy } = getDirectionDelta(bike.direction);
    this.blockedBump = {
      bikeId: bike.id,
      dx,
      dy,
      blockerCell,
      elapsedMs: 0,
      durationMs: 260,
    };
    if (this.sfx.isHapticEnabled()) {
      this.trauma = Math.min(1, this.trauma + 0.42);
    }
    this.sfx.playBlocked();
  }

  animateMagnetOutcome(outcome: MagnetOutcome): void {
    const prev = this.state ?? outcome.nextState;
    const m = this.computeMetrics(prev);
    const pal = BIKE_PALETTE[outcome.clearedColor];

    for (const b of outcome.removedBoardBikes) {
      const { cx, cy } = this.getBikeWorldCenter(m, b);
      for (let p = 0; p < 10; p++) {
        const angle = (Math.PI * 2 * p) / 10;
        const speed = 0.09 + Math.random() * 0.12;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.04,
          size: 4.5 + Math.random() * 3,
          color: p % 2 === 0 ? pal.fill : '#FACC15',
          elapsedMs: 0,
          lifeMs: 420,
        });
      }
    }

    for (const sp of outcome.spawnedBikes) {
      this.spawnSlides.push({
        bikeId: sp.bike.id,
        fromX: sp.fromX,
        fromY: sp.fromY,
        elapsedMs: 0,
        durationMs: 220,
      });
    }

    this.labels.push({
      x: this.viewW / 2,
      y: m.boardY + m.boardH / 2,
      text: 'MAGNET CLEAR!',
      color: pal.fill,
      elapsedMs: 0,
      lifeMs: 700,
    });

    if (this.sfx.isHapticEnabled()) {
      this.trauma = Math.min(1, this.trauma + 0.25);
    }
    this.sfx.playBooster();
    this.state = outcome.nextState;
    this.hintBikeId = null;
  }

  animateShuffle(nextState: GameState): void {
    const m = this.computeMetrics(nextState);
    for (const b of nextState.bikes) {
      const { cx, cy } = this.getBikeWorldCenter(m, b);
      const pal = BIKE_PALETTE[b.color];
      for (let p = 0; p < 3; p++) {
        const angle = Math.random() * Math.PI * 2;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * 0.07,
          vy: Math.sin(angle) * 0.07,
          size: 4,
          color: pal.fill,
          elapsedMs: 0,
          lifeMs: 320,
        });
      }
    }
    this.labels.push({
      x: this.viewW / 2,
      y: m.boardY + m.boardH / 2,
      text: 'SHUFFLED!',
      color: '#38BDF8',
      elapsedMs: 0,
      lifeMs: 650,
    });
    this.sfx.playBooster();
    this.state = nextState;
    this.hintBikeId = null;
  }

  private spawnMatchExplosion(m: BoardMetrics, startIndex: number, color: BikeColor): void {
    const palette = BIKE_PALETTE[color];
    let sumX = 0;
    let centerY = 0;
    for (let i = 0; i < 3; i++) {
      const c = this.getDockSlotCenter(m, startIndex + i);
      sumX += c.x;
      centerY = c.y;
      for (let p = 0; p < 7; p++) {
        const angle = (Math.PI * 2 * p) / 7 + Math.random() * 0.4;
        const speed = 0.08 + Math.random() * 0.14;
        this.particles.push({
          x: c.x,
          y: c.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.05,
          size: 4 + Math.random() * 3.5,
          color: p % 2 === 0 ? palette.fill : '#FACC15',
          elapsedMs: 0,
          lifeMs: 360 + Math.random() * 140,
        });
      }
    }
    this.labels.push({
      x: sumX / 3,
      y: centerY - 14,
      text: 'MATCH 3!',
      color: palette.fill,
      elapsedMs: 0,
      lifeMs: 620,
    });
    if (this.sfx.isHapticEnabled()) {
      this.trauma = Math.min(1, this.trauma + 0.24);
    }
    this.sfx.playMatch();
  }

  private update(dtMs: number): void {
    this.clockMs += dtMs;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dtMs * 0.0028);
    }

    // Update flying bikes
    for (const fb of this.flyingBikes) {
      fb.elapsedMs += dtMs;
      const total = fb.exitDurationMs + fb.flyDurationMs;
      if (!fb.landed && fb.elapsedMs >= total) {
        fb.landed = true;
        this.slotBounces.set(fb.targetSlot, 1);
        if (!fb.triggersMatch) {
          this.sfx.playLand();
        }
      }
    }
    this.flyingBikes = this.flyingBikes.filter(
      (fb) => fb.elapsedMs < fb.exitDurationMs + fb.flyDurationMs
    );

    // Update match-3 celebration sequence
    if (this.matchSeq && this.state) {
      this.matchSeq.elapsedMs += dtMs;
      if (!this.matchSeq.burstDone && this.matchSeq.elapsedMs >= this.matchSeq.waitFlightMs) {
        this.matchSeq.burstDone = true;
        const m = this.computeMetrics(this.state);
        this.spawnMatchExplosion(m, this.matchSeq.matchStartIndex, this.matchSeq.color);
      }
      if (this.matchSeq.elapsedMs >= this.matchSeq.waitFlightMs + this.matchSeq.popDurationMs) {
        this.matchSeq = null;
      }
    }

    // Update garage spawn slides
    for (const sp of this.spawnSlides) {
      sp.elapsedMs += dtMs;
    }
    this.spawnSlides = this.spawnSlides.filter((sp) => sp.elapsedMs < sp.durationMs);

    // Update blocked bump
    if (this.blockedBump) {
      this.blockedBump.elapsedMs += dtMs;
      if (this.blockedBump.elapsedMs >= this.blockedBump.durationMs) {
        this.blockedBump = null;
      }
    }

    // Update dock slot landing bounces
    for (const [slot, val] of this.slotBounces.entries()) {
      const next = val - dtMs * 0.0055;
      if (next <= 0) {
        this.slotBounces.delete(slot);
      } else {
        this.slotBounces.set(slot, next);
      }
    }

    // Update particles
    for (const p of this.particles) {
      p.elapsedMs += dtMs;
      p.x += p.vx * dtMs;
      p.y += p.vy * dtMs;
      p.vy += 0.00028 * dtMs;
    }
    this.particles = this.particles.filter((p) => p.elapsedMs < p.lifeMs);

    // Update floating labels
    for (const lb of this.labels) {
      lb.elapsedMs += dtMs;
      lb.y -= 0.028 * dtMs;
    }
    this.labels = this.labels.filter((lb) => lb.elapsedMs < lb.lifeMs);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    if (!this.state) return;
    const state = this.state;
    const m = this.computeMetrics(state);

    ctx.save();
    if (this.trauma > 0 && this.sfx.isHapticEnabled()) {
      const shake = this.trauma * this.trauma * 5.5;
      const ox = Math.sin(this.clockMs * 0.055) * shake;
      const oy = Math.cos(this.clockMs * 0.071) * shake;
      ctx.translate(ox, oy);
    }

    this.renderParkBackdrop(ctx, state, m);
    this.renderBoardBase(ctx, state, m);
    this.renderObstaclesAndGarages(ctx, state, m);
    this.renderBoardBikes(ctx, state, m);
    this.renderBlockerWarning(ctx, m);
    this.renderReserveRow(ctx, state, m);
    this.renderDockTray(ctx, state, m);
    this.renderFlyingBikes(ctx);
    this.renderParticlesAndLabels(ctx);

    ctx.restore();
  }

  setEquippedSkin(color: BikeColor): void {
    this.equippedSkin = color;
  }

  private renderParkBackdrop(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    m: BoardMetrics
  ): void {
    drawThemeParkBackdrop(ctx, this.viewW, this.viewH, state, m, this.themeImages);
  }

  private renderBoardBase(
    ctx: CanvasRenderingContext2D,
    _state: GameState,
    m: BoardMetrics
  ): void {
    // Dark cartoon curb rim
    drawRoundedRect(ctx, m.boardX - 3, m.boardY - 3, m.boardW + 6, m.boardH + 6, 19);
    ctx.fillStyle = '#231F3E';
    ctx.fill();

    // Seamless asphalt road surface (no boxy grid squares)
    drawRoundedRect(ctx, m.boardX, m.boardY, m.boardW, m.boardH, 16);
    const roadKey = `${m.boardY}:${m.boardH}`;
    if (!this.cachedRoadGrad || this.cachedRoadKey !== roadKey) {
      const roadGrad = ctx.createLinearGradient(m.boardX, m.boardY, m.boardX, m.boardY + m.boardH);
      roadGrad.addColorStop(0, '#333A44');
      roadGrad.addColorStop(1, '#262C34');
      this.cachedRoadGrad = roadGrad;
      this.cachedRoadKey = roadKey;
    }
    ctx.fillStyle = this.cachedRoadGrad;
    ctx.fill();
  }

  private renderObstaclesAndGarages(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    m: BoardMetrics
  ): void {
    // Fixed road barriers
    for (const obs of state.level.obstacles ?? []) {
      const tl = this.getCellTopLeft(m, obs.x, obs.y);
      const cx = tl.x + m.cellSize / 2;
      const cy = tl.y + m.cellSize / 2;
      const size = m.cellSize * 0.9;
      if (!this.sprites.drawSprite(ctx, 'barrier', cx, cy, size, size, 'up')) {
        drawRoundedRect(ctx, tl.x + 4, tl.y + 8, m.cellSize - 8, m.cellSize - 16, 6);
        ctx.fillStyle = '#FACC15';
        ctx.fill();
      }
    }

    // Garages / Tunnels with remaining counter & next-color preview dot
    for (const g of state.garages) {
      const tl = this.getCellTopLeft(m, g.x, g.y);
      const cx = tl.x + m.cellSize / 2;
      const cy = tl.y + m.cellSize / 2;
      const size = m.cellSize * 0.94;

      if (!this.sprites.drawSprite(ctx, 'garage', cx, cy, size, size, g.direction)) {
        drawRoundedRect(ctx, tl.x + 3, tl.y + 3, m.cellSize - 6, m.cellSize - 6, 8);
        ctx.fillStyle = '#1E293B';
        ctx.fill();
      }

      // Next queued bike color dot right at the garage mouth
      if (g.queue.length > 0) {
        const { dx, dy } = getDirectionDelta(g.direction);
        const dotX = cx + dx * (m.cellSize * 0.34);
        const dotY = cy + dy * (m.cellSize * 0.34);
        const nextPalette = BIKE_PALETTE[g.queue[0]];

        ctx.beginPath();
        ctx.arc(dotX, dotY, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = nextPalette.fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }

      // Remaining count badge on garage roof
      const { dx, dy } = getDirectionDelta(g.direction);
      const badgeX = cx - dx * (m.cellSize * 0.12);
      const badgeY = cy - dy * (m.cellSize * 0.12);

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

  private renderBoardBikes(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    m: BoardMetrics
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.clockMs * 0.006);

    for (const bike of state.bikes) {
      const tl = this.getCellTopLeft(m, bike.x, bike.y);
      const isHoriz = bike.direction === 'left' || bike.direction === 'right';
      const boxW = isHoriz ? bike.length * m.cellSize + (bike.length - 1) * m.gap : m.cellSize;
      const boxH = isHoriz ? m.cellSize : bike.length * m.cellSize + (bike.length - 1) * m.gap;

      // Multi-cell unified bay background so 2-cell bikes visually span both cells clearly
      if (bike.length > 1) {
        drawRoundedRect(ctx, tl.x + 2, tl.y + 2, boxW - 4, boxH - 4, 10);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.fill();
      }

      let { cx, cy } = this.getBikeWorldCenter(m, bike);

      // Garage spawn slide interpolation
      const slide = this.spawnSlides.find((s) => s.bikeId === bike.id);
      if (slide) {
        const fromTl = this.getCellTopLeft(m, slide.fromX, slide.fromY);
        const fromCx = fromTl.x + m.cellSize / 2;
        const fromCy = fromTl.y + m.cellSize / 2;
        const k = easeOutCubic(slide.elapsedMs / slide.durationMs);
        cx = fromCx + (cx - fromCx) * k;
        cy = fromCy + (cy - fromCy) * k;
      }

      // Blocked bump lunge
      if (this.blockedBump && this.blockedBump.bikeId === bike.id) {
        const t = this.blockedBump.elapsedMs / this.blockedBump.durationMs;
        const lunge = Math.sin(t * Math.PI * 2) * (1 - t) * 9;
        cx += this.blockedBump.dx * lunge;
        cy += this.blockedBump.dy * lunge;
      }

      const isExitable = state.status === 'playing' && canBikeExit(state, bike.id);
      const isHovered = this.hoveredBikeId === bike.id;
      const isHinted = this.hintBikeId === bike.id;

      // Hover / Free-exit indicator frame
      if (isHovered || isHinted) {
        drawRoundedRect(ctx, tl.x - 1, tl.y - 1, boxW + 2, boxH + 2, 11);
        ctx.lineWidth = isHinted ? 3 : 2;
        ctx.strokeStyle = isHinted
          ? '#FACC15'
          : isExitable
            ? '#93C5FD'
            : '#FCA5A5';
        ctx.stroke();
      }

      // Subtle animated exit chevron on free bikes so players can read traffic flow cleanly
      if (isExitable) {
        const { dx, dy } = getDirectionDelta(bike.direction);
        const tipDist = (isHoriz ? boxW : boxH) / 2 + 2 + pulse * 2.5;
        const tipX = cx + dx * tipDist;
        const tipY = cy + dy * tipDist;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(254, 240, 138, ${0.45 + pulse * 0.45})`;
        ctx.fill();
      }

      const localW = m.cellSize * 1.15;
      const localH =
        bike.length === 2 ? m.cellSize * 2 + m.gap + 4 : m.cellSize * 1.15;
      const scale = isHovered && isExitable ? 1.05 : 1;

      this.drawBikeWithFallback(
        ctx,
        bike,
        cx,
        cy,
        localW * scale,
        localH * scale,
        DIR_ANGLE[bike.direction]
      );

      // Smart Hint pulsing golden badge
      if (isHinted) {
        const ringPad = 4 + pulse * 3;
        drawRoundedRect(
          ctx,
          tl.x - ringPad,
          tl.y - ringPad,
          boxW + ringPad * 2,
          boxH + ringPad * 2,
          13
        );
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FACC15';
        ctx.stroke();
      }
    }
  }

  private renderBlockerWarning(ctx: CanvasRenderingContext2D, m: BoardMetrics): void {
    if (!this.blockedBump || !this.blockedBump.blockerCell) return;
    const { x, y } = this.blockedBump.blockerCell;
    const tl = this.getCellTopLeft(m, x, y);
    const alpha = 1 - this.blockedBump.elapsedMs / this.blockedBump.durationMs;

    drawRoundedRect(ctx, tl.x + 1, tl.y + 1, m.cellSize - 2, m.cellSize - 2, 9);
    ctx.fillStyle = `rgba(230, 57, 70, ${0.28 * alpha})`;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = `rgba(254, 202, 202, ${0.95 * alpha})`;
    ctx.stroke();
  }

  private renderReserveRow(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    m: BoardMetrics
  ): void {
    const reserve = state.reserve ?? [];
    if (reserve.length === 0) return;
    const trayPad = 9;

    // Outer shell for the 3-slot VIP Reserve bay
    drawRoundedRect(ctx, m.reserveX, m.reserveY + 3, m.reserveW, m.reserveH, 14);
    ctx.fillStyle = '#1E1B4B';
    ctx.fill();

    drawRoundedRect(ctx, m.reserveX, m.reserveY, m.reserveW, m.reserveH, 14);
    ctx.fillStyle = '#DBEAFE';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1E3A8A';
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const sx = m.reserveX + trayPad + i * (m.slotSize + m.slotGap);
      const sy = m.reserveY + trayPad;

      drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#93C5FD';
      ctx.stroke();

      if (i < reserve.length) {
        const color = reserve[i];
        const dummy: BikeEntity = {
          id: `reserve-${i}`,
          color,
          x: 0,
          y: 0,
          length: 1,
          direction: 'up',
        };
        const size = m.slotSize * 0.84;
        this.drawBikeWithFallback(
          ctx,
          dummy,
          sx + m.slotSize / 2,
          sy + m.slotSize / 2,
          size,
          size,
          0
        );
      }
    }
  }

  private renderDockTray(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    m: BoardMetrics
  ): void {
    const activeDock = this.matchSeq ? this.matchSeq.dockSnapshot : state.dock;
    const capacity = Math.max(state.level.dockCapacity, activeDock.length);
    const occupiedCount = state.dock.length;
    const isDanger = occupiedCount >= capacity - 2;

    // Tray outer shell (bold cartoon outline + tactile lip)
    drawRoundedRect(ctx, m.trayX, m.trayY + 4, m.trayW, m.trayH, 14);
    ctx.fillStyle = '#231F3E';
    ctx.fill();

    drawRoundedRect(ctx, m.trayX, m.trayY, m.trayW, m.trayH, 14);
    ctx.fillStyle = isDanger ? '#FECDD3' : '#FFE066';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#231F3E';
    ctx.stroke();

    // Count how many bikes of each color are currently still in the air so we don't draw them prematurely
    const inFlightByColor = new Map<BikeColor, number>();
    for (const fb of this.flyingBikes) {
      inFlightByColor.set(fb.bike.color, (inFlightByColor.get(fb.bike.color) ?? 0) + 1);
    }

    // Identify indices in activeDock that are still flying (rightmost items of that color group)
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

      drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#231F3E';
      ctx.stroke();

      const color = activeDock[i];
      if (!color || hiddenIndices.has(i)) {
        continue;
      }

      let scaleX = 1;
      let scaleY = 1;

      // Landing bounce squash-and-stretch
      const bounce = this.slotBounces.get(i) ?? 0;
      if (bounce > 0) {
        const wave = Math.sin(bounce * Math.PI);
        scaleX = 1 + wave * 0.16;
        scaleY = 1 - wave * 0.12;
      }

      // Match-3 pop scale animation
      if (
        this.matchSeq &&
        this.matchSeq.elapsedMs >= this.matchSeq.waitFlightMs &&
        i >= this.matchSeq.matchStartIndex &&
        i < this.matchSeq.matchStartIndex + 3
      ) {
        const pt =
          (this.matchSeq.elapsedMs - this.matchSeq.waitFlightMs) /
          this.matchSeq.popDurationMs;
        const popScale = pt < 0.35 ? 1 + (pt / 0.35) * 0.28 : Math.max(0, 1.28 * (1 - (pt - 0.35) / 0.65));
        scaleX *= popScale;
        scaleY *= popScale;

        // Highlight matched slot glow
        drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 9);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.fill();
      }

      const cx = sx + m.slotSize / 2;
      const cy = sy + m.slotSize / 2;
      const iconSize = m.slotSize * 0.84;

      if (scaleX > 0.02 && scaleY > 0.02) {
        const dummyBike: BikeEntity = {
          id: `dock_${i}`,
          color,
          x: 0,
          y: 0,
          length: 1,
          direction: 'up',
        };
        this.drawBikeWithFallback(
          ctx,
          dummyBike,
          cx,
          cy,
          iconSize * scaleX,
          iconSize * scaleY,
          0
        );
      }
    }
  }

  private renderFlyingBikes(ctx: CanvasRenderingContext2D): void {
    for (const fb of this.flyingBikes) {
      let x: number;
      let y: number;
      let angle: number;
      let w: number;
      let h: number;

      if (fb.elapsedMs <= fb.exitDurationMs) {
        // Phase 1: Accelerate off the road along facing direction
        const t = easeInQuad(fb.elapsedMs / fb.exitDurationMs);
        x = fb.startX + (fb.exitX - fb.startX) * t;
        y = fb.startY + (fb.exitY - fb.startY) * t;
        angle = fb.startAngle;
        w = fb.startW;
        h = fb.startH;
      } else {
        // Phase 2: Quadratic Bezier arc into the target dock slot
        const rawT = (fb.elapsedMs - fb.exitDurationMs) / fb.flyDurationMs;
        const t = easeOutCubic(rawT);
        const ctrlX = (fb.exitX + fb.targetX) / 2;
        const ctrlY = Math.min(fb.exitY, fb.targetY) - 48;

        const inv = 1 - t;
        x = inv * inv * fb.exitX + 2 * inv * t * ctrlX + t * t * fb.targetX;
        y = inv * inv * fb.exitY + 2 * inv * t * ctrlY + t * t * fb.targetY;
        angle = lerpAngle(fb.startAngle, 0, t);

        const lift = 1 + Math.sin(Math.min(1, rawT) * Math.PI) * 0.14;
        w = (fb.startW + (fb.endSize - fb.startW) * t) * lift;
        h = (fb.startH + (fb.endSize - fb.startH) * t) * lift;
      }

      // Flight renders as 1-cell once compacting near dock
      const drawBikeEntity: BikeEntity =
        h < fb.startW * 1.35 ? { ...fb.bike, length: 1 } : fb.bike;
      this.drawBikeWithFallback(ctx, drawBikeEntity, x, y, w, h, angle);
    }
  }

  private renderParticlesAndLabels(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.elapsedMs / p.lifeMs);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const lb of this.labels) {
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

  private drawBikeWithFallback(
    ctx: CanvasRenderingContext2D,
    bike: BikeEntity,
    cx: number,
    cy: number,
    localW: number,
    localH: number,
    angleRad: number
  ): void {
    // Soft ambient occlusion ground shadow for 3D depth (slimmer motorbike footprint)
    ctx.save();
    ctx.translate(cx + 1.5, cy + 3.5);
    ctx.rotate(angleRad);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, localW * 0.24, localH * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const key = `bike-${bike.length}-${bike.color}`;
    if (this.sprites.drawSpriteAngle(ctx, key, cx, cy, localW, localH, angleRad)) {
      if (bike.color === this.equippedSkin) {
        // Subtle gold rider crest on bikes matching the player's equipped Garage skin
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angleRad);
        ctx.beginPath();
        ctx.arc(0, localH * 0.24, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#FACC15';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#78350F';
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // Crisp procedural 3D-shaded fallback if neither PNG nor SVG has finished loading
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
}
