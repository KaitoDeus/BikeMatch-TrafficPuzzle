import type {
  BikeColor,
  BikeEntity,
  Direction,
  GameState,
  MagnetOutcome,
  TapOutcome,
} from '../core/types.ts';
import { canBikeExit, getBikeCells, getDirectionDelta } from '../core/engine.ts';
import { BIKE_PALETTE } from '../ui/design-tokens.ts';
import type { SpriteSheetManager } from './spritesheet.ts';
import type { SoundEffects } from '../audio/sfx.ts';
import { drawThemeParkBackdrop, preloadThemeImages } from './theme-backdrop.ts';

const DEFAULT_WIDTH = 620;
const DEFAULT_HEIGHT = 600;

// Isometric bike SVGs are drawn upright facing South/Down (angle 0),
// keeping board, reserve row, flight, and dock orientations 100% synchronized.
const DIR_ANGLE: Record<Direction, number> = {
  down: 0,
  up: 0,
  right: -0.22,
  left: 0.22,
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
  private tutorialTargetBikeId: string | null = null;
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
  private cachedRoadCanvas: HTMLCanvasElement | null = null;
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

  setTutorialTargetBike(bikeId: string | null): void {
    this.tutorialTargetBikeId = bikeId;
  }

  getBikeScreenPoint(bikeId: string): { x: number; y: number } | null {
    if (!this.state) return null;
    const bike = this.state.bikes.find((b) => b.id === bikeId);
    if (!bike) return null;
    const m = this.computeMetrics(this.state);
    const { cx, cy } = this.getBikeWorldCenter(m, bike);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + (cx / Math.max(1, this.viewW)) * rect.width,
      y: rect.top + (cy / Math.max(1, this.viewH)) * rect.height,
    };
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

    // Build pixel waypoints along the unobstructed BFS exit path (so turning bikes ride around blockers)
    const marginOut = m.cellSize * 0.65;
    let exitWaypoints: Array<{ x: number; y: number }> | undefined;
    let exitX = cx;
    let exitY = m.boardY + m.boardH + marginOut;
    let pathLen = Math.hypot(exitX - cx, exitY - cy);

    if (outcome.exitPath && outcome.exitPath.length > 0) {
      exitWaypoints = outcome.exitPath.map((cell) => {
        const tl = this.getCellTopLeft(m, cell.x, cell.y);
        return { x: tl.x + m.cellSize / 2, y: tl.y + m.cellSize / 2 };
      });
      const lastPt = exitWaypoints[exitWaypoints.length - 1];
      exitX = lastPt.x;
      exitY = m.boardY + m.boardH + marginOut;
      exitWaypoints.push({ x: exitX, y: exitY });
      pathLen = 0;
      for (let i = 1; i < exitWaypoints.length; i++) {
        pathLen += Math.hypot(
          exitWaypoints[i].x - exitWaypoints[i - 1].x,
          exitWaypoints[i].y - exitWaypoints[i - 1].y
        );
      }
    }

    const exitDurationMs = Math.min(340, Math.max(160, pathLen * 1.1));
    const flyDurationMs = 360;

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
      exitWaypoints,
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
      smokeTimerMs: 0,
      landed: false,
      triggersMatch: Boolean(outcome.matched),
    });

    // Initial exhaust smoke burst behind departing isometric bike
    this.spawnExhaustPuff(cx, cy, dx, dy, 5);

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

    // Update flying bikes + continuous rear exhaust smoke trail
    for (const fb of this.flyingBikes) {
      fb.elapsedMs += dtMs;
      fb.smokeTimerMs += dtMs;
      const total = fb.exitDurationMs + fb.flyDurationMs;
      if (fb.elapsedMs < total && fb.smokeTimerMs >= 26) {
        fb.smokeTimerMs = 0;
        const pose = this.getFlyingBikePose(fb);
        const { dx, dy } = getDirectionDelta(fb.bike.direction);
        this.spawnExhaustPuff(pose.x, pose.y, dx, dy, 1);
      }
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

  spawnWinFireworks(): void {
    const palette = ['#FACC15', '#38BDF8', '#F43F5E', '#4ADE80', '#A855F7', '#FB923C'];
    const spots = [
      { x: this.viewW * 0.24, y: this.viewH * 0.24, delay: 0 },
      { x: this.viewW * 0.76, y: this.viewH * 0.22, delay: 140 },
      { x: this.viewW * 0.5, y: this.viewH * 0.18, delay: 260 },
      { x: this.viewW * 0.34, y: this.viewH * 0.38, delay: 420 },
      { x: this.viewW * 0.68, y: this.viewH * 0.36, delay: 560 },
    ];
    for (const s of spots) {
      window.setTimeout(() => {
        if (this.paused) return;
        const baseColor = palette[Math.floor(Math.random() * palette.length)];
        const count = 26;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
          const speed = 0.08 + Math.random() * 0.19;
          this.particles.push({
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
    this.renderEmptyRoadCells(ctx, state, m);
    this.renderObstaclesAndGarages(ctx, state, m);
    this.renderBoardBikes(ctx, state, m);
    this.renderBlockerWarning(ctx, m);
    this.renderReserveRow(ctx, state, m);
    this.renderDockTray(ctx, state, m);
    this.renderFlyingBikes(ctx);
    this.renderParticlesAndLabels(ctx);

    ctx.restore();
  }

  setEquippedSkin(_color: BikeColor): void {
    // Kept for caller compatibility; isometric sprites render cleanly without overlay dots.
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
    state: GameState,
    m: BoardMetrics
  ): void {
    // Beveled concrete curb rim
    drawRoundedRect(ctx, m.boardX - 4, m.boardY - 4, m.boardW + 8, m.boardH + 8, 20);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    drawRoundedRect(ctx, m.boardX - 2, m.boardY - 2, m.boardW + 4, m.boardH + 4, 18);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Cached procedural asphalt texture (mineral grain + subtle tire tracks)
    const w = Math.max(1, Math.round(m.boardW));
    const h = Math.max(1, Math.round(m.boardH));
    const roadKey = `${w}:${h}:${state.level.cols}`;
    if (!this.cachedRoadCanvas || this.cachedRoadKey !== roadKey) {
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

        // Micro-grain mineral aggregate speckles
        let seed = 1337;
        const count = Math.min(4500, Math.floor((w * h) / 28));
        for (let i = 0; i < count; i++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const px = (seed % w);
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const py = (seed % h);
          octx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.038)' : 'rgba(0,0,0,0.09)';
          octx.fillRect(px, py, 1.5, 1.5);
        }

        // Subtle weathered vertical tire tracks per lane
        octx.fillStyle = 'rgba(15, 23, 42, 0.16)';
        for (let c = 0; c < state.level.cols; c++) {
          const lx = m.pad + c * (m.cellSize + m.gap) + m.cellSize * 0.5;
          octx.fillRect(lx - m.cellSize * 0.22, 8, 5.5, h - 16);
          octx.fillRect(lx + m.cellSize * 0.14, 8, 5.5, h - 16);
        }

        // Crisp weathered dashed white lane dividers between road columns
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

        // Solid weathered white stop-bar right above the bottom exit crosswalk row
        const stopY = m.pad + (state.level.rows - 1) * (m.cellSize + m.gap) - m.gap * 0.5;
        if (state.level.rows >= 2) {
          octx.fillStyle = 'rgba(241, 245, 249, 0.24)';
          octx.fillRect(m.pad, stopY - 1.5, w - m.pad * 2, 3);
        }

        // Urban left/right concrete shoulder curb accent dashes
        for (let ry = 14; ry < h - 14; ry += 28) {
          const isYellow = Math.floor(ry / 28) % 2 === 0;
          octx.fillStyle = isYellow ? 'rgba(250, 204, 21, 0.30)' : 'rgba(148, 163, 184, 0.22)';
          octx.fillRect(0, ry, 4, 18);
          octx.fillRect(w - 4, ry, 4, 18);
        }

        // Soft warm top-left ambient sunlit glaze harmonizing asphalt with daylight maps
        const sunGlaze = octx.createLinearGradient(0, 0, w, h);
        sunGlaze.addColorStop(0, 'rgba(255, 247, 224, 0.065)');
        sunGlaze.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
        sunGlaze.addColorStop(1, 'rgba(2, 6, 23, 0.14)');
        octx.fillStyle = sunGlaze;
        octx.fillRect(0, 0, w, h);
      }
      this.cachedRoadCanvas = off;
      this.cachedRoadKey = roadKey;
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(m.boardX, m.boardY, m.boardW, m.boardH, 16);
    ctx.clip();
    if (this.cachedRoadCanvas) {
      ctx.drawImage(this.cachedRoadCanvas, m.boardX, m.boardY, m.boardW, m.boardH);
    }
    ctx.restore();
  }

  private renderEmptyRoadCells(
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

    const rows = state.level.rows;
    const cols = state.level.cols;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const key = `${x},${y}`;
        if (occupied.has(key)) continue;
        const tl = this.getCellTopLeft(m, x, y);
        const cx = tl.x + m.cellSize / 2;
        const cy = tl.y + m.cellSize / 2;

        if (y === rows - 1) {
          // Bottom exit road: crisp zebra crosswalk stripes + subtle southbound exit chevron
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
          // Garage spawn bay: subtle yellow caution box
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          drawRoundedRect(ctx, tl.x + 5, tl.y + 5, m.cellSize - 10, m.cellSize - 10, 6);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          // Interior empty road: subtle corner parking bay ticks & occasional drain grate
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
            // Slotted cast-iron street drainage grate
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

  private renderObstaclesAndGarages(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    m: BoardMetrics
  ): void {
    // Fixed road barriers with grounded contact shadow
    for (const obs of state.level.obstacles ?? []) {
      const tl = this.getCellTopLeft(m, obs.x, obs.y);
      const cx = tl.x + m.cellSize / 2;
      const cy = tl.y + m.cellSize / 2;
      const size = m.cellSize * 0.96;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + m.cellSize * 0.24, m.cellSize * 0.42, m.cellSize * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!this.sprites.drawSprite(ctx, 'barrier', cx, cy, size, size, 'up')) {
        drawRoundedRect(ctx, tl.x + 4, tl.y + 8, m.cellSize - 8, m.cellSize - 16, 6);
        ctx.fillStyle = '#FACC15';
        ctx.fill();
      }
    }

    // Garages / Tunnels with grounded shadow, remaining counter & next-color preview dot
    for (const g of state.garages) {
      const tl = this.getCellTopLeft(m, g.x, g.y);
      const cx = tl.x + m.cellSize / 2;
      const cy = tl.y + m.cellSize / 2;
      const size = m.cellSize * 0.98;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.46)';
      drawRoundedRect(ctx, cx - size * 0.36, cy - size * 0.4 + 3, size * 0.72, size * 0.82, 10);
      ctx.fill();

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

      // Remaining count badge on garage roof (or Golden Padlock if lockedByKey)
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

        // Enlarged Golden Padlock icon with keyhole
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
      const isTutorialTarget = this.tutorialTargetBikeId === bike.id;
      const dimForTutorial = this.tutorialTargetBikeId !== null && !isTutorialTarget;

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

      const localW = m.cellSize * 1.15;
      const localH =
        bike.length === 2 ? m.cellSize * 2 + m.gap + 4 : m.cellSize * 1.15;
      const scale = isHovered && isExitable ? 1.05 : 1;

      // Grounded elliptical AO shadow beneath each bike on the asphalt (cutout has zero baked shadow)
      if (!dimForTutorial) {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
        ctx.beginPath();
        ctx.ellipse(
          cx + 1.5,
          cy + localH * 0.36,
          localW * 0.36,
          localH * 0.14,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }

      if (dimForTutorial) {
        ctx.save();
        ctx.globalAlpha = 0.42;
      }
      this.drawBikeWithFallback(
        ctx,
        bike,
        cx,
        cy,
        localW * scale,
        localH * scale,
        DIR_ANGLE[bike.direction]
      );
      if (dimForTutorial) {
        ctx.restore();
      }

      if (isTutorialTarget) {
        const ringPad = 4 + pulse * 3.5;
        drawRoundedRect(
          ctx,
          tl.x - ringPad,
          tl.y - ringPad,
          boxW + ringPad * 2,
          boxH + ringPad * 2,
          13
        );
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#38BDF8';
        ctx.stroke();
      }

      // Enlarged Golden Key badge on bikes that unlock a sealed Garage
      if (bike.hasKey) {
        const kx = tl.x + boxW - 14;
        const ky = tl.y + 13 + pulse * 1.8;
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(-0.45);
        // Subtle dark backing pill for contrast
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.arc(2, 0, 12.5, 0, Math.PI * 2);
        ctx.fill();
        // Thick golden key shaft & 2 teeth
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(11, 0);
        ctx.moveTo(7, 0);
        ctx.lineTo(7, 4.5);
        ctx.moveTo(11, 0);
        ctx.lineTo(11, 4.5);
        ctx.stroke();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        // Golden key bow (ring)
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-4.5, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-4.5, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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

    // Outer shell for the 3-slot VIP Reserve bay (brushed steel & slate)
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
        const color = reserve[i];
        const dummy: BikeEntity = {
          id: `reserve-${i}`,
          color,
          x: 0,
          y: 0,
          length: 1,
          direction: 'up',
        };
        const size = m.slotSize * 0.92;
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

    // Tray outer shell (sleek brushed dark-slate & champagne-gold metallic bezel)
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

    // Subtle specular top lip highlight
    drawRoundedRect(ctx, m.trayX + 8, m.trayY + 2.5, m.trayW - 16, 2.5, 1.5);
    ctx.fillStyle = isDanger ? 'rgba(254, 205, 211, 0.35)' : 'rgba(254, 240, 138, 0.38)';
    ctx.fill();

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

      // Recessed dark metallic rubber slot well (high contrast for all 6 realistic bike colors)
      drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 10);
      const wellGrad = ctx.createLinearGradient(0, sy, 0, sy + m.slotSize);
      wellGrad.addColorStop(0, '#0F172A');
      wellGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = wellGrad;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = isDanger ? 'rgba(251, 113, 133, 0.45)' : 'rgba(148, 163, 184, 0.32)';
      ctx.stroke();

      // Subtle inner floor shadow for depth
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      drawRoundedRect(ctx, sx + 3, sy + m.slotSize - 8, m.slotSize - 6, 5, 3);
      ctx.fill();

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
        drawRoundedRect(ctx, sx, sy, m.slotSize, m.slotSize, 10);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.fill();
      }

      const cx = sx + m.slotSize / 2;
      const cy = sy + m.slotSize / 2;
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

  private spawnExhaustPuff(
    bx: number,
    by: number,
    dx: number,
    dy: number,
    count: number
  ): void {
    const colors = ['#F1F5F9', '#E2E8F0', '#CBD5E1'];
    for (let i = 0; i < count; i++) {
      // Rear exhaust in 3/4 isometric sits slightly upper-right behind the bike
      const ox = bx + 11 - dx * 8 + (Math.random() - 0.5) * 7;
      const oy = by - 14 - dy * 10 + (Math.random() - 0.5) * 6;
      this.particles.push({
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

  private getFlyingBikePose(fb: FlyingBikeAnim): {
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

    // Subtle banking lean along the curve while keeping isometric bike upright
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

  private renderFlyingBikes(ctx: CanvasRenderingContext2D): void {
    for (const fb of this.flyingBikes) {
      const { x, y, angle, w, h } = this.getFlyingBikePose(fb);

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
    const key = `bike-${bike.length}-${bike.color}`;
    if (this.sprites.drawSpriteAngle(ctx, key, cx, cy, localW, localH, angleRad)) {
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
