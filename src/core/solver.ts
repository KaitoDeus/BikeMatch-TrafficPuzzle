import type { BikeColor, GameState, KeyColor, LevelData } from './types.ts';
import {
  canBikeExit,
  createInitialState,
  getBikeCells,
  getBikeKeyColor,
  getDirectionDelta,
  getGarageLockColor,
  tapBike,
} from './engine.ts';

export interface SolveResult {
  solvable: boolean;
  minMoves: number | null;
  optimalPeakDock: number | null;
  visitedStates: number;
  winningMoveIds: string[];
}

/**
 * Validates level geometry, bounds, cell overlaps, and color multiples of 3.
 */
export function validateLevelSchema(level: LevelData): string[] {
  const errors: string[] = [];
  if (level.cols <= 0 || level.rows <= 0) {
    errors.push('Invalid grid dimensions');
  }
  if (level.dockCapacity < 3) {
    errors.push('dockCapacity must be >= 3');
  }

  const usedCells = new Map<string, string>();
  const claimCell = (x: number, y: number, owner: string) => {
    if (x < 0 || x >= level.cols || y < 0 || y >= level.rows) {
      errors.push(`${owner} out of bounds at (${x},${y})`);
      return;
    }
    const key = `${x},${y}`;
    if (usedCells.has(key)) {
      errors.push(`Overlap at (${x},${y}) between ${usedCells.get(key)} and ${owner}`);
    } else {
      usedCells.set(key, owner);
    }
  };

  for (const obs of level.obstacles ?? []) {
    claimCell(obs.x, obs.y, 'obstacle');
  }

  for (const sig of level.signals ?? []) {
    if (!Number.isInteger(sig.period) || sig.period < 1) {
      errors.push(`signal:${sig.id} must have integer period >= 1`);
    }
    claimCell(sig.x, sig.y, `signal:${sig.id}`);
  }

  const colorCounts = new Map<BikeColor, number>();
  const addColor = (c: BikeColor) => colorCounts.set(c, (colorCounts.get(c) ?? 0) + 1);
  const availableKeys = new Set<KeyColor>();
  const requiredLocks = new Set<KeyColor>();

  for (const g of level.garages ?? []) {
    claimCell(g.x, g.y, `garage:${g.id}`);
    const lc = getGarageLockColor(g);
    if (lc) requiredLocks.add(lc);
    const { dx, dy } = getDirectionDelta(g.direction);
    const sx = g.x + dx;
    const sy = g.y + dy;
    if (sx < 0 || sx >= level.cols || sy < 0 || sy >= level.rows) {
      errors.push(`garage:${g.id} exit (${sx},${sy}) points outside board`);
    }
    for (const c of g.queue) {
      addColor(c);
    }
  }

  const seenIds = new Set<string>();
  for (const bike of level.bikes) {
    if (seenIds.has(bike.id)) {
      errors.push(`Duplicate bike id: ${bike.id}`);
    }
    seenIds.add(bike.id);
    const kc = getBikeKeyColor(bike);
    if (kc) availableKeys.add(kc);
    addColor(bike.color);
    for (const cell of getBikeCells(bike)) {
      claimCell(cell.x, cell.y, `bike:${bike.id}`);
    }
  }

  for (const lockColor of requiredLocks) {
    if (!availableKeys.has(lockColor)) {
      errors.push(`Locked garage requires "${lockColor}" key, but no bike carries it`);
    }
  }

  for (const [color, count] of colorCounts.entries()) {
    if (count % 3 !== 0) {
      errors.push(`Color "${color}" has count=${count} (not divisible by 3)`);
    }
  }

  return errors;
}

/**
 * Canonical state hash: sorted remaining bike IDs + garage queue lengths + sorted dock color counts.
 * Dock group ordering is isomorphic because matching colors always insert adjacent to their own group.
 */
export function serializeCanonicalState(state: GameState): string {
  const bikeKey = state.bikes
    .map((b) => (b.hiddenColor ? `${b.id}${b.revealed ? 'R' : 'H'}` : b.id))
    .sort()
    .join(',');
  const garageKey = state.garages
    .map((g) => {
      const lc = getGarageLockColor(g);
      return `${lc ? `L${lc[0]}` : 'U'}${g.queue.length}`;
    })
    .join(',');

  const counts = new Map<string, number>();
  for (const c of state.dock) {
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const dockKey = [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([c, n]) => `${c}${n}`)
    .join('');

  const signals = state.level.signals ?? [];
  const signalKey =
    signals.length > 0
      ? '|' +
        signals
          .map((s) => {
            const p = Math.max(1, Math.floor(s.period));
            const cyc = p * 2;
            return ((state.moves + (s.phaseOffset ?? 0)) % cyc + cyc) % cyc;
          })
          .join(',')
      : '';

  return `${bikeKey}|${garageKey}|${dockKey}${signalKey}`;
}

interface SearchNode {
  state: GameState;
  peakDock: number;
  path: string[];
  score: number;
}

/**
 * Solves from ANY valid GameState (initial level or mid-game state for live Smart Hint).
 * Uses canonical multiset hashing + heuristic best-first search.
 * Because every valid move removes 1 bike permanently, all winning paths from `startState`
 * require the exact same minimum number of moves (`remainingBikes + queuedGarageBikes`).
 */
export function solveFromState(startState: GameState, maxStates = 80000): SolveResult {
  if (startState.status === 'won') {
    return {
      solvable: true,
      minMoves: startState.moves,
      optimalPeakDock: startState.dock.length,
      visitedStates: 1,
      winningMoveIds: [],
    };
  }
  if (startState.status === 'lost') {
    return {
      solvable: false,
      minMoves: null,
      optimalPeakDock: null,
      visitedStates: 1,
      winningMoveIds: [],
    };
  }

  const visited = new Set<string>([serializeCanonicalState(startState)]);
  // Bucket priority queue by integer heuristic score (lower score = deeper progress + cleaner dock)
  const buckets = new Map<number, SearchNode[]>();
  let minBucket = 0;

  const computeScore = (s: GameState): number => {
    // Prefer fewer occupied dock slots and more moves completed
    // Shift by +500 so bucket indices stay non-negative
    return 500 + s.dock.length * 4 - s.moves * 2;
  };

  const startScore = computeScore(startState);
  buckets.set(startScore, [
    { state: startState, peakDock: startState.dock.length, path: [], score: startScore },
  ]);
  minBucket = startScore;
  let queuedCount = 1;

  const popBest = (): SearchNode | undefined => {
    while (queuedCount > 0) {
      const list = buckets.get(minBucket);
      if (list && list.length > 0) {
        queuedCount--;
        return list.pop()!;
      }
      minBucket++;
    }
    return undefined;
  };

  const pushNode = (node: SearchNode): void => {
    let list = buckets.get(node.score);
    if (!list) {
      list = [];
      buckets.set(node.score, list);
    }
    list.push(node);
    if (node.score < minBucket) {
      minBucket = node.score;
    }
    queuedCount++;
  };

  while (queuedCount > 0 && visited.size < maxStates) {
    const current = popBest();
    if (!current) break;

    const { state } = current;

    // Order candidate moves: completing a pair/triplet in dock first!
    const dockCounts = new Map<BikeColor, number>();
    for (const c of state.dock) {
      dockCounts.set(c, (dockCounts.get(c) ?? 0) + 1);
    }

    const exitable = state.bikes.filter((b) => canBikeExit(state, b.id));
    exitable.sort((a, b) => (dockCounts.get(a.color) ?? 0) - (dockCounts.get(b.color) ?? 0));

    for (const bike of exitable) {
      const next = tapBike(state, bike.id);
      if (!next) continue;
      const nextPeak = Math.max(current.peakDock, next.dock.length);

      if (next.status === 'won') {
        return {
          solvable: true,
          minMoves: next.moves,
          optimalPeakDock: nextPeak,
          visitedStates: visited.size + 1,
          winningMoveIds: [...current.path, bike.id],
        };
      }
      if (next.status === 'lost') continue;

      const key = serializeCanonicalState(next);
      if (!visited.has(key)) {
        visited.add(key);
        pushNode({
          state: next,
          peakDock: nextPeak,
          path: [...current.path, bike.id],
          score: computeScore(next),
        });
      }
    }
  }

  return {
    solvable: false,
    minMoves: null,
    optimalPeakDock: null,
    visitedStates: visited.size,
    winningMoveIds: [],
  };
}

export function solveLevel(level: LevelData, maxStates = 80000): SolveResult {
  return solveFromState(createInitialState(level), maxStates);
}

/**
 * Estimates difficulty via seeded deterministic Monte Carlo random playouts.
 * Lower randomWinRate = requires deeper deliberate lookahead.
 */
export function estimateRandomWinRate(level: LevelData, trials = 400): number {
  let seed = 1337 + level.id * 97;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  let wins = 0;
  for (let t = 0; t < trials; t++) {
    let state = createInitialState(level);
    while (state.status === 'playing') {
      const legal = state.bikes.filter((b) => canBikeExit(state, b.id));
      if (legal.length === 0) break;
      const pick = legal[Math.floor(nextRand() * legal.length)];
      const next = tapBike(state, pick.id);
      if (!next) break;
      state = next;
    }
    if (state.status === 'won') wins++;
  }
  return (wins / trials) * 100;
}
