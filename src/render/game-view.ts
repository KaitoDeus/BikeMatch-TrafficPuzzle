import type {
  BikeColor,
  BikeEntity,
  GameState,
  MagnetOutcome,
  TapOutcome,
} from '../core/types.ts';
import { getDirectionDelta } from '../core/engine.ts';
import { renderTrafficSignals } from './board-mechanics.ts';
import { renderBlockerWarning, renderBoardBikes } from './game-view-bikes.ts';
import type { SpriteSheetManager } from './spritesheet.ts';
import type { SoundEffects } from '../audio/sfx.ts';
import { drawThemeParkBackdrop, preloadThemeImages } from './theme-backdrop.ts';
import {
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  getCellTopLeft,
  type BlockedBumpAnim,
  type BoardMetrics,
  type FloatingLabel,
  type FlyingBikeAnim,
  type MatchSequenceAnim,
  type Particle,
  type SpawnSlideAnim,
} from './board-types.ts';
import {
  applyMagnetOutcomeAnimation,
  applyShuffleAnimation,
  applyTapOutcomeAnimation,
  spawnMatchExplosion,
  type GameAnimHost,
} from './game-view-anim.ts';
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
      if (rect.width >= 160 && rect.height >= 120) {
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
    const isCompactH = this.viewH < 340;
    const slotGap = isCompactH ? 4 : 6;
    const trayPad = isCompactH ? 5 : 9;
    const reserveGap = isCompactH ? 6 : 8;
    const bottomPad = isCompactH ? 8 : 10;
    const maxTrayW = Math.min(this.viewW - 20, 640);
    const rawSlot = Math.floor(
      (maxTrayW - trayPad * 2 - slotGap * (dockCapacity - 1)) / dockCapacity
    );
    const hasReserve = (state.reserve?.length ?? 0) > 0;
    const trayCount = hasReserve ? 2 : 1;
    const maxTrayRegion = Math.max(44, Math.floor(this.viewH * (hasReserve ? 0.36 : 0.24)));
    const maxSlotByH = Math.max(
      16,
      Math.floor((maxTrayRegion - (hasReserve ? reserveGap : 0) - trayCount * trayPad * 2) / trayCount)
    );
    const slotSize = Math.max(16, Math.min(78, rawSlot, maxSlotByH));
    const trayW = trayPad * 2 + dockCapacity * slotSize + (dockCapacity - 1) * slotGap;
    const trayH = slotSize + trayPad * 2;
    const reserveW = trayPad * 2 + 3 * slotSize + 2 * slotGap;
    const reserveH = trayH;
    const trayX = Math.floor((this.viewW - trayW) / 2);
    const trayY = hasReserve
      ? Math.max(4, this.viewH - trayH - reserveGap - reserveH - bottomPad)
      : Math.max(4, this.viewH - trayH - bottomPad);

    const boardMarginTop = isCompactH ? 16 : 12;
    const boardToTrayGap = isCompactH ? 8 : 14;
    const availBoardH = Math.max(36, trayY - boardMarginTop - boardToTrayGap);
    const availBoardW = Math.max(120, this.viewW - (isCompactH ? 16 : 24));
    const pad = isCompactH ? 5 : 12;
    const gap = cols >= 6 ? (isCompactH ? 3 : 5) : (isCompactH ? 4 : 7);
    const maxDim = Math.max(cols, rows);
    const maxCellCap = Math.floor((620 - pad * 2 - gap * (maxDim - 1)) / maxDim);
    const cellW = Math.floor((availBoardW - pad * 2 - gap * (cols - 1)) / cols);
    const cellH = Math.floor((availBoardH - pad * 2 - gap * (rows - 1)) / rows);
    const cellSize = Math.max(10, Math.min(cellW, cellH, maxCellCap));

    const boardW = pad * 2 + cols * cellSize + (cols - 1) * gap;
    const boardH = pad * 2 + rows * cellSize + (rows - 1) * gap;
    const boardX = Math.floor((this.viewW - boardW) / 2);
    const boardY = Math.max(boardMarginTop, Math.floor((trayY - boardToTrayGap - boardH) / 2));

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
      reserveY: trayY + trayH + reserveGap,
      reserveW,
      reserveH,
      slotSize,
      slotGap,
      trayPad,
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
    const reserve = this.state.reserve ?? [];

    for (let i = 0; i < reserve.length; i++) {
      const sx = m.reserveX + m.trayPad + i * (m.slotSize + m.slotGap);
      const sy = m.reserveY + m.trayPad;
      if (lx >= sx && lx <= sx + m.slotSize && ly >= sy && ly <= sy + m.slotSize) {
        return i;
      }
    }
    return null;
  }

  private asAnimHost(): GameAnimHost {
    return {
      state: this.state,
      viewW: this.viewW,
      sfx: this.sfx,
      flyingBikes: this.flyingBikes,
      matchSeq: this.matchSeq,
      spawnSlides: this.spawnSlides,
      blockedBump: this.blockedBump,
      particles: this.particles,
      labels: this.labels,
      trauma: this.trauma,
      hintBikeId: this.hintBikeId,
      computeMetrics: (s) => this.computeMetrics(s),
      getBikeWorldCenter: (m, b) => this.getBikeWorldCenter(m, b),
    };
  }

  private syncAnimHost(host: GameAnimHost): void {
    this.state = host.state;
    this.matchSeq = host.matchSeq;
    this.blockedBump = host.blockedBump;
    this.trauma = host.trauma;
    this.hintBikeId = host.hintBikeId;
  }

  animateTapOutcome(outcome: TapOutcome): void {
    const host = this.asAnimHost();
    applyTapOutcomeAnimation(host, outcome);
    this.syncAnimHost(host);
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
    const host = this.asAnimHost();
    applyMagnetOutcomeAnimation(host, outcome);
    this.syncAnimHost(host);
  }

  animateShuffle(nextState: GameState): void {
    const host = this.asAnimHost();
    applyShuffleAnimation(host, nextState);
    this.syncAnimHost(host);
  }

  spawnWinFireworks(): void {
    queueWinFireworks(this.viewW, this.viewH, () => this.paused, this.particles);
  }

  setEquippedSkin(_color: BikeColor): void {
    // Kept for caller compatibility.
  }

  private spawnMatchExplosion(m: BoardMetrics, startIndex: number, color: BikeColor): void {
    const host = this.asAnimHost();
    spawnMatchExplosion(host, m, startIndex, color);
    this.syncAnimHost(host);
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
    renderBoardBikes({
      ctx,
      sprites: this.sprites,
      state,
      m,
      clockMs: this.clockMs,
      hoveredBikeId: this.hoveredBikeId,
      hintBikeId: this.hintBikeId,
      tutorialTargetBikeId: this.tutorialTargetBikeId,
      spawnSlides: this.spawnSlides,
      blockedBump: this.blockedBump,
      getBikeWorldCenter: (metrics, bike) => this.getBikeWorldCenter(metrics, bike),
    });
    renderBlockerWarning(ctx, m, this.blockedBump);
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
}
