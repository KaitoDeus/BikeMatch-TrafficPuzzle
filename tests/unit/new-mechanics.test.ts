import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { LevelData } from '../../src/core/types.ts';
import {
  applyMagnet,
  applyTap,
  canBikeExit,
  createInitialState,
  getSignalMovesUntilFlip,
  isBikeHidden,
  isSignalRed,
} from '../../src/core/engine.ts';
import {
  serializeCanonicalState,
  solveLevel,
  validateLevelSchema,
} from '../../src/core/solver.ts';

describe('New Puzzle Mechanics (Phase 2)', () => {
  it('unlocks only garages matching the exited bike keyColor', () => {
    const level: LevelData = {
      id: 101,
      name: 'Colored Keys Test',
      cols: 4,
      rows: 3,
      dockCapacity: 7,
      garages: [
        {
          id: 'g_gold',
          x: 0,
          y: 0,
          direction: 'down',
          lockedByKey: true,
          lockColor: 'gold',
          queue: ['red', 'red', 'red'],
        },
        {
          id: 'g_cyan',
          x: 3,
          y: 0,
          direction: 'down',
          lockedByKey: true,
          lockColor: 'cyan',
          queue: ['blue', 'blue', 'blue'],
        },
      ],
      bikes: [
        { id: 'kg', color: 'orange', x: 1, y: 2, length: 1, direction: 'down', hasKey: true, keyColor: 'gold' },
        { id: 'kc', color: 'orange', x: 2, y: 2, length: 1, direction: 'down', hasKey: true, keyColor: 'cyan' },
        { id: 'o3', color: 'orange', x: 0, y: 2, length: 1, direction: 'down' },
      ],
    };

    let state = createInitialState(level, 1);
    expect(validateLevelSchema(level)).toEqual([]);

    const out1 = applyTap(state, 'kg');
    expect(out1).not.toBeNull();
    state = out1!.nextState;
    expect(state.garages[0].lockedByKey).toBe(false);
    expect(state.garages[1].lockedByKey).toBe(true);
    expect(out1!.spawnedBikes.some((s) => s.garageId === 'g_gold')).toBe(true);

    const out2 = applyTap(state, 'kc');
    expect(out2).not.toBeNull();
    expect(out2!.nextState.garages[1].lockedByKey).toBe(false);
    expect(out2!.spawnedBikes.some((s) => s.garageId === 'g_cyan')).toBe(true);
  });

  it('blocks exits on red Traffic Signal phases and opens on green phases', () => {
    const signal = { id: 's1', x: 1, y: 1, period: 2, phaseOffset: 0 };
    expect(isSignalRed(signal, 0)).toBe(false);
    expect(getSignalMovesUntilFlip(signal, 0)).toBe(2);
    expect(isSignalRed(signal, 1)).toBe(false);
    expect(getSignalMovesUntilFlip(signal, 1)).toBe(1);
    expect(isSignalRed(signal, 2)).toBe(true);
    expect(isSignalRed(signal, 3)).toBe(true);
    expect(isSignalRed(signal, 4)).toBe(false);

    const level: LevelData = {
      id: 102,
      name: 'Signal Gate Test',
      cols: 3,
      rows: 3,
      dockCapacity: 7,
      obstacles: [
        { x: 0, y: 1 },
        { x: 2, y: 1 },
      ],
      signals: [signal],
      bikes: [
        { id: 'inner', color: 'red', x: 1, y: 0, length: 1, direction: 'down' },
        { id: 'p1', color: 'red', x: 0, y: 2, length: 1, direction: 'down' },
        { id: 'p2', color: 'red', x: 2, y: 2, length: 1, direction: 'down' },
      ],
    };

    let state = createInitialState(level, 1);
    expect(canBikeExit(state, 'inner')).toBe(true);
    const hashGreen = serializeCanonicalState(state);

    state = applyTap(state, 'p1')!.nextState;
    state = applyTap(state, 'p2')!.nextState;
    expect(state.moves).toBe(2);
    expect(isSignalRed(signal, state.moves)).toBe(true);
    expect(canBikeExit(state, 'inner')).toBe(false);
    expect(state.status).toBe('lost');
    expect(state.lossReason).toBe('deadlock');

    const hashRed = serializeCanonicalState({ ...state, status: 'playing' });
    expect(hashRed).not.toBe(hashGreen);
  });

  it('reveals Mystery Bikes when an adjacent cell clears via tap or magnet', () => {
    const level: LevelData = {
      id: 103,
      name: 'Mystery Tarp Test',
      cols: 3,
      rows: 3,
      dockCapacity: 7,
      obstacles: [
        { x: 0, y: 1 },
        { x: 2, y: 1 },
      ],
      bikes: [
        { id: 'hidden', color: 'green', x: 1, y: 0, length: 1, direction: 'down', hiddenColor: true },
        { id: 'front', color: 'green', x: 1, y: 1, length: 1, direction: 'down' },
        { id: 'side', color: 'green', x: 1, y: 2, length: 1, direction: 'down' },
      ],
    };

    let state = createInitialState(level, 1);
    expect(isBikeHidden(state.bikes[0])).toBe(true);

    const outSide = applyTap(state, 'side');
    expect(outSide).not.toBeNull();
    // Clearing non-adjacent (1,2) keeps (1,0) concealed while (1,1) still blocks it
    expect(isBikeHidden(outSide!.nextState.bikes.find((b) => b.id === 'hidden')!)).toBe(true);

    const out = applyTap(outSide!.nextState, 'front');
    expect(out).not.toBeNull();
    expect(out!.nextState.bikes.find((b) => b.id === 'hidden')?.revealed).toBe(true);
    expect(out!.revealedBikeIds).toContain('hidden');

    // Magnet removal adjacent to a hidden bike also reveals it
    const level2: LevelData = {
      ...level,
      bikes: [
        { id: 'h2', color: 'blue', x: 1, y: 0, length: 1, direction: 'down', hiddenColor: true },
        { id: 'm1', color: 'red', x: 1, y: 1, length: 1, direction: 'down' },
        { id: 'm2', color: 'red', x: 0, y: 2, length: 1, direction: 'down' },
        { id: 'm3', color: 'red', x: 2, y: 2, length: 1, direction: 'down' },
        { id: 'b2', color: 'blue', x: 0, y: 0, length: 1, direction: 'down' },
        { id: 'b3', color: 'blue', x: 2, y: 0, length: 1, direction: 'down' },
      ],
    };
    const s2 = { ...createInitialState(level2, 1), dock: [] };
    const mag = applyMagnet({ ...s2, dock: ['red'] });
    expect(mag).not.toBeNull();
    expect(mag!.revealedBikeIds).toContain('h2');
  });

  it('supports 2-cell Cargo BFS pathfinding from front occupied cell', () => {
    const level: LevelData = {
      id: 104,
      name: 'Cargo Exit Test',
      cols: 3,
      rows: 3,
      dockCapacity: 7,
      obstacles: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 0, y: 1 },
        { x: 2, y: 1 },
      ],
      bikes: [
        { id: 'cargo', color: 'purple', x: 1, y: 0, length: 2, direction: 'down' },
        { id: 'b2', color: 'purple', x: 0, y: 2, length: 1, direction: 'down' },
        { id: 'b3', color: 'purple', x: 2, y: 2, length: 1, direction: 'down' },
      ],
    };
    const state = createInitialState(level, 1);
    expect(canBikeExit(state, 'cargo')).toBe(true);
    const out = applyTap(state, 'cargo');
    expect(out?.exitPath?.length).toBeGreaterThanOrEqual(2);
  });

  it('validates and solves every shipped level in manifest.json', () => {
    const manifest = JSON.parse(
      readFileSync(resolve('public/levels/manifest.json'), 'utf-8')
    ) as { levels: string[] };
    expect(manifest.levels.length).toBeGreaterThanOrEqual(25);

    for (const file of manifest.levels) {
      const level = JSON.parse(
        readFileSync(resolve('public/levels', file), 'utf-8')
      ) as LevelData;
      expect(validateLevelSchema(level), `${file} schema`).toEqual([]);
      const res = solveLevel(level);
      expect(res.solvable, `${file} solvable`).toBe(true);
    }
  });
});
