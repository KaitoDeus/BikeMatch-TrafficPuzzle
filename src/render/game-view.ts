import type {
  BikeColor,
  BikeEntity,
  GameState,
  MagnetOutcome,
  TapOutcome,
} from '../core/types.ts';
import {
  canBikeExit,
  getBikeKeyColor,
  getDirectionDelta,
  isBikeHidden,
} from '../core/engine.ts';
import { renderColoredKeyBadge, renderMysteryTarp, renderTrafficSignals } from './board-mechanics.ts';
import { BIKE_PALETTE } from '../ui/design-tokens.ts';
import type { SpriteSheetManager } from './spritesheet.ts';
import type { SoundEffects } from '../audio/sfx.ts';
import { drawThemeParkBackdrop, preloadThemeImages } from './theme-backdrop.ts';
import {
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  DIR_ANGLE,
  drawRoundedRect,
  easeOutCubic,
  getCellTopLeft,
  getDockSlotCenter,
  type BlockedBumpAnim,
  type BoardMetrics,
  type FloatingLabel,
  type FlyingBikeAnim,
  type MatchSequenceAnim,
  type Particle,
  type SpawnSlideAnim,
} from './board-types.ts';
import {
  drawBikeWithFallback,
  getFlyingBikePose,
  queueWinFireworks,
  renderParticlesAndLabels,
  spawnExhaustPuff,
} from './board-vfx.ts';
import {
  renderBoardBase,
  renderDockTray,
  renderEmptyRoadCells,
  renderObstaclesAndGarages,
  renderReserveRow,
  type RoadCache,
} from './board-trays.ts';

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
  private roadCache: RoadCache = { canvas: null, key: '' };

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
    const reserveW = trayPad * 2 + 3 * slotSize + 2 * slotGap;
    const reserveH = trayH;
    const trayX = Math.floor((this.viewW - trayW) / 2);
    const trayY = hasReserve
      ? Math.max(200, this.viewH - trayH - reserveH - 18)
      : Math.max(240, this.viewH - trayH - 10);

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
    const boardY = Math.max(12, Math.floor((trayY - 14 - boardH) / 2));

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
      reserveX: trayX,
      reserveY: trayY + trayH + 8,
      reserveW,
      reserveH,
      slotSize,
      slotGap,
    };
  }

  private getBikeWorldCenter(m: BoardMetrics, bike: BikeEntity): { cx: number; cy: number } {
    const tl = getCellTopLeft(m, bike.x, bike.y);
    const isHoriz = bike.direction === 'left' || bike.direction === 'right';
    const spanW = isHoriz ? bike.length * m.cellSize + (bike.length - 1) * m.gap : m.cellSize;
    const spanH = isHoriz ? m.cellSize : bike.length * m.cellSize + (bike.length - 1) * m.gap;
    return { cx: tl.x + spanW / 2, cy: tl.y + spanH / 2 };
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

  hitTestBike(clientX: number, clientY: number): string | null {
    if (!this.state) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const lx = ((clientX - rect.left) / rect.width) * this.viewW;
    const ly = ((clientY - rect.top) / rect.height) * this.viewH;
    const m = this.computeMetrics(this.state);

    for (const margin of [0, 6]) {
      for (const bike of this.state.bikes) {
        const tl = getCellTopLeft(m, bike.x, bike.y);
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

  animateTapOutcome(outcome: TapOutcome): void {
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

    const marginOut = m.cellSize * 0.65;
    let exitWaypoints: Array<{ x: number; y: number }> | undefined;
    let exitX = cx;
    let exitY = m.boardY + m.boardH + marginOut;
    let pathLen = Math.hypot(exitX - cx, exitY - cy);

    if (outcome.exitPath && outcome.exitPath.length > 0) {
      exitWaypoints = outcome.exitPath.map((cell) => {
        const tl = getCellTopLeft(m, cell.x, cell.y);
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
    const slotCenter = getDockSlotCenter(m, outcome.insertIndex);
    const startH =
      outcome.tappedBike.length === 2 ? m.cellSize * 2 + m.gap - 6 : m.cellSize * 0.88;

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

    spawnExhaustPuff(this.particles, cx, cy, dx, dy, 5);
    this.sfx.playExit();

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

    if (outcome.revealedBikeIds && outcome.revealedBikeIds.length > 0) {
      for (const rid of outcome.revealedBikeIds) {
        const rb = outcome.nextState.bikes.find((b) => b.id === rid);
        if (!rb) continue;
        const { cx: rcx, cy: rcy } = this.getBikeWorldCenter(m, rb);
        const pal = BIKE_PALETTE[rb.color];
        for (let p = 0; p < 8; p++) {
          const ang = (Math.PI * 2 * p) / 8;
          this.particles.push({
            x: rcx,
            y: rcy,
            vx: Math.cos(ang) * 0.08,
            vy: Math.sin(ang) * 0.08 - 0.03,
            size: 4,
            color: p % 2 === 0 ? pal.fill : '#FDE047',
            elapsedMs: 0,
            lifeMs: 360,
          });
        }
      }
      this.labels.push({
        x: this.viewW / 2,
        y: m.boardY + 30,
        text: 'REVEALED!',
        color: '#FACC15',
        elapsedMs: 0,
        lifeMs: 600,
      });
    }

    this.state = outcome.nextState;
    this.hintBikeId = null;
    this.blockedBump = null;
  }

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

  spawnWinFireworks(): void {
    queueWinFireworks(this.viewW, this.viewH, () => this.paused, this.particles);
  }

  setEquippedSkin(_color: BikeColor): void {
    // Kept for caller compatibility.
  }

  private spawnMatchExplosion(m: BoardMetrics, startIndex: number, color: BikeColor): void {
    const palette = BIKE_PALETTE[color];
    let sumX = 0;
    let centerY = 0;
    for (let i = 0; i < 3; i++) {
      const c = getDockSlotCenter(m, startIndex + i);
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
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dtMs * 0.0028);

    for (const fb of this.flyingBikes) {
      fb.elapsedMs += dtMs;
      fb.smokeTimerMs += dtMs;
      const total = fb.exitDurationMs + fb.flyDurationMs;
      if (fb.elapsedMs < total && fb.smokeTimerMs >= 26) {
        fb.smokeTimerMs = 0;
        const pose = getFlyingBikePose(fb);
        const { dx, dy } = getDirectionDelta(fb.bike.direction);
        spawnExhaustPuff(this.particles, pose.x, pose.y, dx, dy, 1);
      }
      if (!fb.landed && fb.elapsedMs >= total) {
        fb.landed = true;
        this.slotBounces.set(fb.targetSlot, 1);
        if (!fb.triggersMatch) this.sfx.playLand();
      }
    }
    this.flyingBikes = this.flyingBikes.filter(
      (fb) => fb.elapsedMs < fb.exitDurationMs + fb.flyDurationMs
    );

    if (this.matchSeq && this.state) {
      this.matchSeq.elapsedMs += dtMs;
      if (!this.matchSeq.burstDone && this.matchSeq.elapsedMs >= this.matchSeq.waitFlightMs) {
        this.matchSeq.burstDone = true;
        this.spawnMatchExplosion(
          this.computeMetrics(this.state),
          this.matchSeq.matchStartIndex,
          this.matchSeq.color
        );
      }
      if (this.matchSeq.elapsedMs >= this.matchSeq.waitFlightMs + this.matchSeq.popDurationMs) {
        this.matchSeq = null;
      }
    }

    for (const sp of this.spawnSlides) sp.elapsedMs += dtMs;
    this.spawnSlides = this.spawnSlides.filter((sp) => sp.elapsedMs < sp.durationMs);

    if (this.blockedBump) {
      this.blockedBump.elapsedMs += dtMs;
      if (this.blockedBump.elapsedMs >= this.blockedBump.durationMs) this.blockedBump = null;
    }

    for (const [slot, val] of this.slotBounces.entries()) {
      const next = val - dtMs * 0.0055;
      if (next <= 0) this.slotBounces.delete(slot);
      else this.slotBounces.set(slot, next);
    }

    for (const p of this.particles) {
      p.elapsedMs += dtMs;
      p.x += p.vx * dtMs;
      p.y += p.vy * dtMs;
      p.vy += 0.00028 * dtMs;
    }
    this.particles = this.particles.filter((p) => p.elapsedMs < p.lifeMs);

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
      ctx.translate(
        Math.sin(this.clockMs * 0.055) * shake,
        Math.cos(this.clockMs * 0.071) * shake
      );
    }

    drawThemeParkBackdrop(ctx, this.viewW, this.viewH, state, m, this.themeImages);
    renderBoardBase(ctx, state, m, this.roadCache);
    renderEmptyRoadCells(ctx, state, m);
    renderTrafficSignals(ctx, state, m, this.clockMs);
    renderObstaclesAndGarages(ctx, this.sprites, state, m);
    this.renderBoardBikes(ctx, state, m);
    this.renderBlockerWarning(ctx, m);
    renderReserveRow(ctx, this.sprites, state, m);
    renderDockTray(ctx, this.sprites, state, m, this.matchSeq, this.flyingBikes, this.slotBounces);
    for (const fb of this.flyingBikes) {
      const { x, y, angle, w, h } = getFlyingBikePose(fb);
      const drawBikeEntity: BikeEntity = h < fb.startW * 1.35 ? { ...fb.bike, length: 1 } : fb.bike;
      drawBikeWithFallback(ctx, this.sprites, drawBikeEntity, x, y, w, h, angle);
    }
    renderParticlesAndLabels(ctx, this.particles, this.labels);
    ctx.restore();
  }

  private renderBoardBikes(ctx: CanvasRenderingContext2D, state: GameState, m: BoardMetrics): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.clockMs * 0.006);

    for (const bike of state.bikes) {
      const tl = getCellTopLeft(m, bike.x, bike.y);
      const isHoriz = bike.direction === 'left' || bike.direction === 'right';
      const boxW = isHoriz ? bike.length * m.cellSize + (bike.length - 1) * m.gap : m.cellSize;
      const boxH = isHoriz ? m.cellSize : bike.length * m.cellSize + (bike.length - 1) * m.gap;

      if (bike.length > 1) {
        drawRoundedRect(ctx, tl.x + 2, tl.y + 2, boxW - 4, boxH - 4, 10);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.fill();
      }

      let { cx, cy } = this.getBikeWorldCenter(m, bike);
      const slide = this.spawnSlides.find((s) => s.bikeId === bike.id);
      if (slide) {
        const fromTl = getCellTopLeft(m, slide.fromX, slide.fromY);
        const fromCx = fromTl.x + m.cellSize / 2;
        const fromCy = fromTl.y + m.cellSize / 2;
        const k = easeOutCubic(slide.elapsedMs / slide.durationMs);
        cx = fromCx + (cx - fromCx) * k;
        cy = fromCy + (cy - fromCy) * k;
      }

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

      if (isHovered || isHinted) {
        drawRoundedRect(ctx, tl.x - 1, tl.y - 1, boxW + 2, boxH + 2, 11);
        ctx.lineWidth = isHinted ? 3 : 2;
        ctx.strokeStyle = isHinted ? '#FACC15' : isExitable ? '#93C5FD' : '#FCA5A5';
        ctx.stroke();
      }

      const localW = m.cellSize * 1.15;
      const localH = bike.length === 2 ? m.cellSize * 2 + m.gap + 4 : m.cellSize * 1.15;
      const scale = isHovered && isExitable ? 1.05 : 1;

      if (!dimForTutorial && !isBikeHidden(bike)) {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
        ctx.beginPath();
        ctx.ellipse(cx + 1.5, cy + boxH * 0.36, boxW * 0.38, Math.max(8, boxH * 0.14), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const drawAngle =
        bike.length === 2 && isHoriz
          ? bike.direction === 'right'
            ? -Math.PI / 2
            : Math.PI / 2
          : DIR_ANGLE[bike.direction];

      if (dimForTutorial) {
        ctx.save();
        ctx.globalAlpha = 0.42;
      }
      if (isBikeHidden(bike)) {
        renderMysteryTarp(ctx, cx, cy, boxW, boxH, pulse);
      } else {
        drawBikeWithFallback(
          ctx,
          this.sprites,
          bike,
          cx,
          cy,
          localW * scale,
          localH * scale,
          drawAngle
        );
      }
      if (dimForTutorial) ctx.restore();

      if (isTutorialTarget) {
        const ringPad = 4 + pulse * 3.5;
        drawRoundedRect(ctx, tl.x - ringPad, tl.y - ringPad, boxW + ringPad * 2, boxH + ringPad * 2, 13);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#38BDF8';
        ctx.stroke();
      }

      const keyColor = getBikeKeyColor(bike);
      if (keyColor) {
        renderColoredKeyBadge(ctx, tl.x, tl.y, boxW, pulse, keyColor);
      }

      if (isHinted) {
        const ringPad = 4 + pulse * 3;
        drawRoundedRect(ctx, tl.x - ringPad, tl.y - ringPad, boxW + ringPad * 2, boxH + ringPad * 2, 13);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FACC15';
        ctx.stroke();
      }
    }
  }

  private renderBlockerWarning(ctx: CanvasRenderingContext2D, m: BoardMetrics): void {
    if (!this.blockedBump || !this.blockedBump.blockerCell) return;
    const { x, y } = this.blockedBump.blockerCell;
    const tl = getCellTopLeft(m, x, y);
    const alpha = 1 - this.blockedBump.elapsedMs / this.blockedBump.durationMs;
    drawRoundedRect(ctx, tl.x + 1, tl.y + 1, m.cellSize - 2, m.cellSize - 2, 9);
    ctx.fillStyle = `rgba(230, 57, 70, ${0.28 * alpha})`;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = `rgba(254, 202, 202, ${0.95 * alpha})`;
    ctx.stroke();
  }
}
