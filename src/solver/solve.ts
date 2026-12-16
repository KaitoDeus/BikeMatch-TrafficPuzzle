import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import type { BikeColor, GameState, LevelData } from '../core/types.ts';
import {
  applyMagnet,
  applyTap,
  canBikeExit,
  cloneState,
  createInitialState,
  shuffleBoardColors,
} from '../core/engine.ts';
import {
  estimateRandomWinRate,
  serializeCanonicalState,
  solveLevel,
  validateLevelSchema,
} from '../core/solver.ts';

function verifySolutionReplay(level: LevelData, moveIds: string[]): boolean {
  let state = createInitialState(level);
  for (const id of moveIds) {
    const outcome = applyTap(state, id);
    if (!outcome) return false;
    state = outcome.nextState;
  }
  return state.status === 'won';
}

function verifyUndoInvariant(levels: LevelData[], iterations = 1000): boolean {
  let seed = 424242;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let i = 0; i < iterations; i++) {
    const level = levels[i % levels.length];
    const state = createInitialState(level);
    const snapshot = cloneState(state);
    const beforeHash = JSON.stringify(state);

    const legal = state.bikes.filter((b) => canBikeExit(state, b.id));
    if (legal.length === 0) continue;
    const pick = legal[Math.floor(nextRand() * legal.length)];
    applyTap(state, pick.id);

    // Original state and cloned undo snapshot must remain unmutated
    if (JSON.stringify(snapshot) !== beforeHash || JSON.stringify(state) !== beforeHash) {
      return false;
    }
    if (serializeCanonicalState(snapshot) !== serializeCanonicalState(state)) {
      return false;
    }
  }
  return true;
}

function allColorsDivisibleByThree(state: GameState): boolean {
  const counts = new Map<BikeColor, number>();
  const add = (c: BikeColor) => counts.set(c, (counts.get(c) ?? 0) + 1);
  for (const c of state.dock) add(c);
  for (const b of state.bikes) add(b.color);
  for (const g of state.garages) {
    for (const c of g.queue) add(c);
  }
  for (const cnt of counts.values()) {
    if (cnt % 3 !== 0) return false;
  }
  return true;
}

function verifyBoosterColorInvariant(levels: LevelData[], trials = 300): boolean {
  for (let i = 0; i < trials; i++) {
    const level = levels[i % levels.length];
    let state = createInitialState(level);
    // Advance 1-3 legal moves
    for (let step = 0; step < (i % 4); step++) {
      const legal = state.bikes.filter((b) => canBikeExit(state, b.id));
      if (legal.length === 0 || state.status !== 'playing') break;
      const next = applyTap(state, legal[i % legal.length].id);
      if (!next) break;
      state = next.nextState;
    }
    if (state.status !== 'playing') continue;

    const shuffled = shuffleBoardColors(state, 9000 + i);
    if (shuffled && !allColorsDivisibleByThree(shuffled)) return false;

    const magnet = applyMagnet(state);
    if (magnet && !allColorsDivisibleByThree(magnet.nextState)) return false;
  }
  return true;
}

function main(): void {
  const manifestPath = resolve('public/levels/manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as { levels: string[] };

  let allPassed = true;
  const loadedLevels: LevelData[] = [];

  for (const file of manifest.levels) {
    const level = JSON.parse(readFileSync(resolve('public/levels', file), 'utf-8')) as LevelData;
    loadedLevels.push(level);
    const schemaErrors = validateLevelSchema(level);

    if (schemaErrors.length > 0) {
      allPassed = false;
      console.error(`${file}: INVALID SCHEMA -> ${schemaErrors.join('; ')}`);
      continue;
    }

    const result = solveLevel(level);
    const winRate = estimateRandomWinRate(level, 500);
    const replayedOk = result.solvable && verifySolutionReplay(level, result.winningMoveIds);

    if (!result.solvable || !replayedOk) {
      allPassed = false;
      console.error(`${file}: UNSOLVABLE or REPLAY FAILED [states=${result.visitedStates}]`);
    } else {
      console.log(
        `${file}: SOLVABLE (minMoves=${result.minMoves}, peakDock=${result.optimalPeakDock}/${level.dockCapacity}, randomWinRate=${winRate.toFixed(1)}%) [states=${result.visitedStates}]`
      );
    }
  }

  const undoOk = verifyUndoInvariant(loadedLevels, 1000);
  console.log(`Undo immutability check (1,000 random moves): ${undoOk ? 'PASS' : 'FAIL'}`);
  if (!undoOk) {
    allPassed = false;
  }

  const boostersOk = verifyBoosterColorInvariant(loadedLevels, 300);
  console.log(`Booster color-triplet invariant (300 states): ${boostersOk ? 'PASS' : 'FAIL'}`);
  if (!boostersOk) {
    allPassed = false;
  }

  if (!allPassed) {
    process.exitCode = 1;
  }
}

main();
