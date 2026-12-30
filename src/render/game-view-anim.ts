import type {
  BikeColor,
  BikeEntity,
  GameState,
  MagnetOutcome,
  TapOutcome,
} from '../core/types.ts';
import { getDirectionDelta } from '../core/engine.ts';
import { BIKE_PALETTE } from '../ui/design-tokens.ts';
import type { SoundEffects } from '../audio/sfx.ts';
import {
  DIR_ANGLE,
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
import { spawnExhaustPuff } from './board-vfx.ts';

export interface GameAnimHost {
  state: GameState | null;
  viewW: number;
  sfx: SoundEffects;
  flyingBikes: FlyingBikeAnim[];
  matchSeq: MatchSequenceAnim | null;
  spawnSlides: SpawnSlideAnim[];
  blockedBump: BlockedBumpAnim | null;
  particles: Particle[];
  labels: FloatingLabel[];
  trauma: number;
  hintBikeId: string | null;
  computeMetrics: (state: GameState) => BoardMetrics;
  getBikeWorldCenter: (m: BoardMetrics, bike: BikeEntity) => { cx: number; cy: number };
}

export function spawnMatchExplosion(
  host: GameAnimHost,
  m: BoardMetrics,
  startIndex: number,
  color: BikeColor,
): void {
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
      host.particles.push({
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
  host.labels.push({
    x: sumX / 3,
    y: centerY - 14,
    text: 'MATCH 3!',
    color: palette.fill,
    elapsedMs: 0,
    lifeMs: 620,
  });
  if (host.sfx.isHapticEnabled()) host.trauma = Math.min(1, host.trauma + 0.24);
  host.sfx.playMatch();
}

export function applyTapOutcomeAnimation(host: GameAnimHost, outcome: TapOutcome): void {
  if (host.matchSeq && host.state) {
    if (!host.matchSeq.burstDone) {
      spawnMatchExplosion(
        host,
        host.computeMetrics(host.state),
        host.matchSeq.matchStartIndex,
        host.matchSeq.color,
      );
    }
    host.matchSeq = null;
  }

  const prevState = host.state ?? outcome.nextState;
  const m = host.computeMetrics(prevState);
  const { cx, cy } = host.getBikeWorldCenter(m, outcome.tappedBike);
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
        exitWaypoints[i].y - exitWaypoints[i - 1].y,
      );
    }
  }

  const exitDurationMs = Math.min(340, Math.max(160, pathLen * 1.1));
  const flyDurationMs = 360;
  const slotCenter = getDockSlotCenter(m, outcome.insertIndex);
  const startH = outcome.tappedBike.length === 2 ? m.cellSize * 2 + m.gap - 6 : m.cellSize * 0.88;

  host.flyingBikes.push({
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

  spawnExhaustPuff(host.particles, cx, cy, dx, dy, 5);
  host.sfx.playExit();

  for (const sp of outcome.spawnedBikes) {
    host.spawnSlides.push({ bikeId: sp.bike.id, fromX: sp.fromX, fromY: sp.fromY, elapsedMs: 0, durationMs: 220 });
    host.sfx.playGarageSpawn();
  }

  if (outcome.matched) {
    host.matchSeq = {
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
      const { cx: rcx, cy: rcy } = host.getBikeWorldCenter(m, rb);
      const pal = BIKE_PALETTE[rb.color];
      for (let p = 0; p < 8; p++) {
        const ang = (Math.PI * 2 * p) / 8;
        host.particles.push({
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
    host.labels.push({ x: host.viewW / 2, y: m.boardY + 30, text: 'REVEALED!', color: '#FACC15', elapsedMs: 0, lifeMs: 600 });
  }

  host.state = outcome.nextState;
  host.hintBikeId = null;
  host.blockedBump = null;
}

export function applyMagnetOutcomeAnimation(host: GameAnimHost, outcome: MagnetOutcome): void {
  const prev = host.state ?? outcome.nextState;
  const m = host.computeMetrics(prev);
  const pal = BIKE_PALETTE[outcome.clearedColor];
  for (const b of outcome.removedBoardBikes) {
    const { cx, cy } = host.getBikeWorldCenter(m, b);
    for (let p = 0; p < 10; p++) {
      const angle = (Math.PI * 2 * p) / 10;
      const speed = 0.09 + Math.random() * 0.12;
      host.particles.push({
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
    host.spawnSlides.push({ bikeId: sp.bike.id, fromX: sp.fromX, fromY: sp.fromY, elapsedMs: 0, durationMs: 220 });
  }
  host.labels.push({ x: host.viewW / 2, y: m.boardY + m.boardH / 2, text: 'MAGNET CLEAR!', color: pal.fill, elapsedMs: 0, lifeMs: 700 });
  if (host.sfx.isHapticEnabled()) host.trauma = Math.min(1, host.trauma + 0.25);
  host.sfx.playBooster();
  host.state = outcome.nextState;
  host.hintBikeId = null;
}

export function applyShuffleAnimation(host: GameAnimHost, nextState: GameState): void {
  const m = host.computeMetrics(nextState);
  for (const b of nextState.bikes) {
    const { cx, cy } = host.getBikeWorldCenter(m, b);
    const pal = BIKE_PALETTE[b.color];
    for (let p = 0; p < 3; p++) {
      const angle = Math.random() * Math.PI * 2;
      host.particles.push({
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
  host.labels.push({ x: host.viewW / 2, y: m.boardY + m.boardH / 2, text: 'SHUFFLED!', color: '#38BDF8', elapsedMs: 0, lifeMs: 650 });
  host.sfx.playBooster();
  host.state = nextState;
  host.hintBikeId = null;
}
