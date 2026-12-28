import { describe, expect, it } from 'vitest';
import type { LevelData } from '../../src/core/types.ts';
import {
  applyMagnet,
  applyReserveTap,
  applyTap,
  canBikeExit,
  createInitialState,
  shuffleBoardColors,
  stashDockToReserve,
  unlockExtraDockSlot,
} from '../../src/core/engine.ts';

function makeSimpleLevel(overrides: Partial<LevelData> = {}): LevelData {
  return {
    id: 99,
    name: 'Test Level',
    cols: 3,
    rows: 3,
    dockCapacity: 7,
    obstacles: [],
    garages: [],
    bikes: [
      { id: 'b1', color: 'red', x: 0, y: 2, length: 1, direction: 'down' },
      { id: 'b2', color: 'red', x: 1, y: 2, length: 1, direction: 'down' },
      { id: 'b3', color: 'red', x: 2, y: 2, length: 1, direction: 'down' },
    ],
    ...overrides,
  };
}

describe('Core Puzzle Engine (src/core/engine.ts)', () => {
  it('allows bikes with an open 4-way BFS lane to exit and blocks trapped bikes', () => {
    const level = makeSimpleLevel({
      cols: 4,
      rows: 3,
      obstacles: [
        { x: 0, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 1 },
      ],
      bikes: [
        { id: 'trapped', color: 'blue', x: 1, y: 1, length: 1, direction: 'down' },
        { id: 'free', color: 'blue', x: 1, y: 0, length: 1, direction: 'down' },
        { id: 'b3', color: 'blue', x: 0, y: 2, length: 1, direction: 'down' },
      ],
    });
    const state = createInitialState(level, 1);
    expect(canBikeExit(state, 'trapped')).toBe(false);
    expect(canBikeExit(state, 'free')).toBe(true);
    expect(canBikeExit(state, 'b3')).toBe(true);
  });

  it('clears a Match-3 triplet in the dock and wins when all bikes are cleared', () => {
    let state = createInitialState(makeSimpleLevel(), 1);

    const o1 = applyTap(state, 'b1');
    expect(o1?.matched).toBeUndefined();
    expect(o1?.nextState.dock).toEqual(['red']);
    state = o1!.nextState;

    const o2 = applyTap(state, 'b2');
    expect(o2?.matched).toBeUndefined();
    expect(o2?.nextState.dock).toEqual(['red', 'red']);
    state = o2!.nextState;

    const o3 = applyTap(state, 'b3');
    expect(o3?.matched).toEqual({ startIndex: 0, color: 'red' });
    expect(o3?.nextState.dock).toEqual([]);
    expect(o3?.nextState.status).toBe('won');
  });

  it('unlocks key-locked garages when Magnet clears a key-bearing bike', () => {
    const level = makeSimpleLevel({
      cols: 4,
      rows: 3,
      garages: [
        {
          id: 'g_locked',
          x: 3,
          y: 0,
          direction: 'down',
          lockedByKey: true,
          queue: ['blue', 'blue', 'blue'],
        },
      ],
      bikes: [
        { id: 'k1', color: 'orange', x: 0, y: 2, length: 1, direction: 'down', hasKey: true },
        { id: 'k2', color: 'orange', x: 1, y: 2, length: 1, direction: 'down' },
        { id: 'k3', color: 'orange', x: 2, y: 2, length: 1, direction: 'down' },
      ],
    });

    const state = createInitialState(level, 1);
    const magnet = applyMagnet(state);
    expect(magnet).not.toBeNull();
    expect(magnet!.nextState.garages[0].lockedByKey).toBe(false);
    // Once unlocked, 1 blue bike spawns from g_locked into (3,1)
    expect(magnet!.spawnedBikes.length).toBe(1);
    expect(magnet!.nextState.bikes.length).toBe(1);
  });

  it('stashes dock bikes to Park 3 reserve and allows tapping them back', () => {
    const level = makeSimpleLevel({
      bikes: [
        { id: 'r1', color: 'red', x: 0, y: 2, length: 1, direction: 'down' },
        { id: 'r2', color: 'red', x: 1, y: 2, length: 1, direction: 'down' },
        { id: 'r3', color: 'red', x: 2, y: 2, length: 1, direction: 'down' },
        { id: 'b1', color: 'blue', x: 0, y: 1, length: 1, direction: 'down' },
        { id: 'b2', color: 'blue', x: 1, y: 1, length: 1, direction: 'down' },
        { id: 'b3', color: 'blue', x: 2, y: 1, length: 1, direction: 'down' },
      ],
    });
    let state = createInitialState(level, 1);
    state = applyTap(state, 'r1')!.nextState;
    state = applyTap(state, 'b1')!.nextState;
    expect(state.dock).toEqual(['red', 'blue']);

    const stashed = stashDockToReserve(state);
    expect(stashed).not.toBeNull();
    expect(stashed!.nextState.dock).toEqual([]);
    expect(stashed!.nextState.reserve).toEqual(['red', 'blue']);

    const back = applyReserveTap(stashed!.nextState, 0);
    expect(back).not.toBeNull();
    expect(back!.nextState.dock).toEqual(['red']);
    expect(back!.nextState.reserve).toEqual(['blue']);
  });

  it('grants temporary 8th dock slot for 1 tap and reverts capacity afterward', () => {
    const bikes = [
      { id: 'a1', color: 'red' as const, x: 0, y: 2, length: 1 as const, direction: 'down' as const },
      { id: 'a2', color: 'red' as const, x: 1, y: 2, length: 1 as const, direction: 'down' as const },
      { id: 'a3', color: 'red' as const, x: 2, y: 2, length: 1 as const, direction: 'down' as const },
    ];
    const base = createInitialState(
      makeSimpleLevel({
        dockCapacity: 3,
        bikes,
      }),
      1
    );
    let state = applyTap(base, 'a1')!.nextState;
    state = { ...state, status: 'lost', lossReason: 'dock_full', dock: ['blue', 'green', 'yellow'] };

    const revived = unlockExtraDockSlot(state);
    expect(revived).not.toBeNull();
    expect(revived!.status).toBe('playing');
    expect(revived!.extraSlotActive).toBe(true);
    expect(revived!.level.dockCapacity).toBe(4);

    // After 1 tap, extraSlotActive expires back to 3 (or 4 -> 3)
    const afterOneTap = applyTap(revived!, 'a2');
    expect(afterOneTap).not.toBeNull();
    expect(afterOneTap!.nextState.extraSlotActive).toBe(false);
    expect(afterOneTap!.nextState.level.dockCapacity).toBe(3);
  });

  it('preserves color counts divisible by 3 on shuffleBoardColors', () => {
    const state = createInitialState(
      makeSimpleLevel({
        bikes: [
          { id: '1', color: 'red', x: 0, y: 2, length: 1, direction: 'down' },
          { id: '2', color: 'red', x: 1, y: 2, length: 1, direction: 'down' },
          { id: '3', color: 'red', x: 2, y: 2, length: 1, direction: 'down' },
          { id: '4', color: 'blue', x: 0, y: 1, length: 1, direction: 'down' },
          { id: '5', color: 'blue', x: 1, y: 1, length: 1, direction: 'down' },
          { id: '6', color: 'blue', x: 2, y: 1, length: 1, direction: 'down' },
        ],
      }),
      1
    );
    const shuffled = shuffleBoardColors(state, 123);
    expect(shuffled).not.toBeNull();
    const reds = shuffled!.bikes.filter((b) => b.color === 'red').length;
    const blues = shuffled!.bikes.filter((b) => b.color === 'blue').length;
    expect(reds).toBe(3);
    expect(blues).toBe(3);
  });

  it('detects deadlock after applyReserveTap empties reserve with only trapped bikes left', () => {
    const level = makeSimpleLevel({
      cols: 3,
      rows: 3,
      dockCapacity: 7,
      obstacles: [
        { x: 0, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 1 },
      ],
      bikes: [{ id: 'trapped', color: 'blue', x: 1, y: 1, length: 1, direction: 'down' }],
    });
    const state = {
      ...createInitialState(level, 1),
      dock: ['red' as const],
      reserve: ['blue' as const],
    };
    const res = applyReserveTap(state, 0);
    expect(res).not.toBeNull();
    expect(res!.nextState.status).toBe('lost');
    expect(res!.nextState.lossReason).toBe('deadlock');
  });
});
