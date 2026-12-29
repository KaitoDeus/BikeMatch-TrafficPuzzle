import type {
  BikeColor,
  BikeEntity,
  GameState,
  KeyColor,
  LevelData,
  LossReason,
  MagnetOutcome,
  TapOutcome,
} from './types.ts';
import {
  canBikeExit,
  cloneState,
  consumeTemporaryExtraSlot,
  getBikeCells,
  getBikeKeyColor,
  getDirectionDelta,
  getGarageLockColor,
  getRemainingBikeCount,
  revealEligibleMysteryBikes,
} from './engine.ts';

/**
 * Pure Booster 1: Shuffles the colors of all remaining bikes across the board and garages.
 * Preserves exact color totals (% 3 === 0) when combined with `state.dock`.
 */
export function shuffleBoardColors(state: GameState, seed = Date.now()): GameState | null {
  if (state.status !== 'playing') return null;
  const totalRemaining = getRemainingBikeCount(state);
  if (totalRemaining <= 1) return null;

  const pool: BikeColor[] = [];
  for (const b of state.bikes) pool.push(b.color);
  for (const g of state.garages) {
    for (const c of g.queue) pool.push(c);
  }

  const distinct = new Set(pool);
  if (distinct.size <= 1) return null;

  let rng = (seed >>> 0) || 123456789;
  const nextRand = (): number => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 0x100000000;
  };

  const originalBoardColors = state.bikes.map((b) => b.color).join(',');
  let shuffled = [...pool];

  for (let attempt = 0; attempt < 8; attempt++) {
    shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    if (shuffled.slice(0, state.bikes.length).join(',') !== originalBoardColors) {
      break;
    }
  }

  let cursor = 0;
  const nextBikes = state.bikes.map((b) => ({
    ...b,
    color: shuffled[cursor++],
  }));
  const nextGarages = state.garages.map((g) => ({
    ...g,
    queue: g.queue.map(() => shuffled[cursor++]),
  }));

  return {
    level: state.level,
    bikes: nextBikes,
    garages: nextGarages,
    dock: [...state.dock],
    reserve: [...(state.reserve ?? [])],
    extraSlotUsed: state.extraSlotUsed,
    extraSlotActive: state.extraSlotActive,
    status: 'playing',
    moves: state.moves,
  };
}

/**
 * Pure Booster 2: Magnet pulls and clears a full triplet (3) of one color across dock + board + garages,
 * keeping every color's total count divisible by 3.
 */
export function applyMagnet(state: GameState): MagnetOutcome | null {
  if (state.status !== 'playing') return null;
  if (state.bikes.length === 0 && state.dock.length === 0) return null;

  let targetColor: BikeColor | null = null;
  if (state.dock.length > 0) {
    const counts = new Map<BikeColor, number>();
    for (const c of state.dock) {
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    let bestCount = -1;
    for (const [color, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        targetColor = color;
      }
    }
  } else if (state.bikes.length > 0) {
    targetColor = state.bikes[0].color;
  }

  if (!targetColor) return null;

  let needed = 3;
  const nextDock: BikeColor[] = [];
  for (const c of state.dock) {
    if (c === targetColor && needed > 0) {
      needed--;
    } else {
      nextDock.push(c);
    }
  }

  const candidates = state.bikes.filter((b) => b.color === targetColor);
  candidates.sort((a, b) => {
    const aFree = canBikeExit(state, a.id) ? 1 : 0;
    const bFree = canBikeExit(state, b.id) ? 1 : 0;
    return aFree - bFree;
  });

  const removeIds = new Set<string>();
  const removedBoardBikes: BikeEntity[] = [];
  for (const b of candidates) {
    if (needed <= 0) break;
    removeIds.add(b.id);
    removedBoardBikes.push({ ...b });
    needed--;
  }

  const nextBikes = state.bikes.filter((b) => !removeIds.has(b.id)).map((b) => ({ ...b }));
  const nextGarages = state.garages.map((g) => ({ ...g, queue: [...g.queue] }));

  const unlockedGarages: Array<{ id: string; x: number; y: number }> = [];
  const removedKeys = new Set<KeyColor>();
  for (const b of removedBoardBikes) {
    const kc = getBikeKeyColor(b);
    if (kc) removedKeys.add(kc);
  }
  if (removedKeys.size > 0) {
    for (const g of nextGarages) {
      const lc = getGarageLockColor(g);
      if (lc && removedKeys.has(lc)) {
        g.lockedByKey = false;
        unlockedGarages.push({ id: g.id, x: g.x, y: g.y });
      }
    }
  }

  if (needed > 0) {
    for (const g of nextGarages) {
      if (needed <= 0) break;
      const filtered: BikeColor[] = [];
      for (const c of g.queue) {
        if (c === targetColor && needed > 0) {
          needed--;
        } else {
          filtered.push(c);
        }
      }
      g.queue = filtered;
    }
  }

  const occupied = new Set<string>();
  for (const obs of state.level.obstacles ?? []) occupied.add(`${obs.x},${obs.y}`);
  for (const sig of state.level.signals ?? []) occupied.add(`${sig.x},${sig.y}`);
  for (const g of nextGarages) occupied.add(`${g.x},${g.y}`);
  for (const b of nextBikes) {
    for (const c of getBikeCells(b)) occupied.add(`${c.x},${c.y}`);
  }

  const spawnedBikes: TapOutcome['spawnedBikes'] = [];
  for (const g of nextGarages) {
    if (g.lockedByKey || g.queue.length === 0) continue;
    const { dx, dy } = getDirectionDelta(g.direction);
    const sx = g.x + dx;
    const sy = g.y + dy;
    const key = `${sx},${sy}`;
    if (
      sx >= 0 &&
      sx < state.level.cols &&
      sy >= 0 &&
      sy < state.level.rows &&
      !occupied.has(key)
    ) {
      const remainingBeforePop = g.queue.length;
      const color = g.queue.shift()!;
      const spawned: BikeEntity = {
        id: `${g.id}_q${remainingBeforePop}`,
        color,
        x: sx,
        y: sy,
        length: 1,
        direction: g.direction,
      };
      nextBikes.push(spawned);
      occupied.add(key);
      spawnedBikes.push({ garageId: g.id, fromX: g.x, fromY: g.y, bike: spawned });
    }
  }

  const { level: nextLevel, extraSlotActive } = consumeTemporaryExtraSlot(state);
  const currentReserve = [...(state.reserve ?? [])];
  const vacatedCells = removedBoardBikes.flatMap((b) => getBikeCells(b));
  const probe: GameState = {
    level: nextLevel,
    bikes: nextBikes,
    garages: nextGarages,
    dock: nextDock,
    reserve: currentReserve,
    status: 'playing',
    moves: state.moves + 1,
  };
  const revealedBikeIds = revealEligibleMysteryBikes(nextBikes, vacatedCells, probe);

  const allGaragesEmpty = nextGarages.every((g) => g.queue.length === 0);
  let status: GameState['status'] = 'playing';
  let lossReason: LossReason | undefined;

  if (
    nextBikes.length === 0 &&
    allGaragesEmpty &&
    nextDock.length === 0 &&
    currentReserve.length === 0
  ) {
    status = 'won';
  } else if (nextBikes.length > 0) {
    if (!nextBikes.some((b) => canBikeExit(probe, b.id)) && currentReserve.length === 0) {
      status = 'lost';
      lossReason = 'deadlock';
    }
  }

  return {
    nextState: {
      level: nextLevel,
      bikes: nextBikes,
      garages: nextGarages,
      dock: nextDock,
      reserve: currentReserve,
      extraSlotUsed: state.extraSlotUsed,
      extraSlotActive,
      status,
      lossReason,
      moves: state.moves + 1,
    },
    clearedColor: targetColor,
    removedBoardBikes,
    spawnedBikes,
    unlockedGarages: unlockedGarages.length > 0 ? unlockedGarages : undefined,
    revealedBikeIds: revealedBikeIds.length > 0 ? revealedBikeIds : undefined,
  };
}

/**
 * Pure Booster: Moves up to 3 bikes from the main dock into the dedicated 3-slot reserve row.
 */
export function stashDockToReserve(
  state: GameState
): { nextState: GameState; stashedCount: number } | null {
  if (state.status !== 'playing') return null;
  const reserve = [...(state.reserve ?? [])];
  const freeSlots = 3 - reserve.length;
  if (freeSlots <= 0 || state.dock.length === 0) return null;

  const takeCount = Math.min(freeSlots, state.dock.length);
  const moved = state.dock.slice(0, takeCount);
  const nextDock = state.dock.slice(takeCount);
  const nextReserve = [...reserve, ...moved];

  return {
    nextState: {
      ...cloneState(state),
      dock: nextDock,
      reserve: nextReserve,
      moves: state.moves + 1,
    },
    stashedCount: takeCount,
  };
}

/**
 * Moves a bike at `reserveIndex` from the 3-slot reserve row back into the main dock,
 * resolving any Match-3 and updating win/loss status.
 */
export function applyReserveTap(
  state: GameState,
  reserveIndex: number
): {
  nextState: GameState;
  color: BikeColor;
  insertIndex: number;
  dockBeforeMatch: BikeColor[];
  matched?: { startIndex: number; color: BikeColor };
} | null {
  if (state.status !== 'playing') return null;
  const reserve = [...(state.reserve ?? [])];
  if (reserveIndex < 0 || reserveIndex >= reserve.length) return null;
  if (state.dock.length >= state.level.dockCapacity) return null;

  const color = reserve[reserveIndex];
  reserve.splice(reserveIndex, 1);

  const dockBeforeMatch = [...state.dock];
  let insertIndex = dockBeforeMatch.length;
  for (let i = dockBeforeMatch.length - 1; i >= 0; i--) {
    if (dockBeforeMatch[i] === color) {
      insertIndex = i + 1;
      break;
    }
  }
  dockBeforeMatch.splice(insertIndex, 0, color);

  const resolvedDock = [...dockBeforeMatch];
  let matched: { startIndex: number; color: BikeColor } | undefined;
  let runStart = 0;
  while (runStart < resolvedDock.length) {
    let runEnd = runStart + 1;
    while (runEnd < resolvedDock.length && resolvedDock[runEnd] === resolvedDock[runStart]) {
      runEnd++;
    }
    if (runEnd - runStart >= 3) {
      matched = { startIndex: runStart, color: resolvedDock[runStart] };
      resolvedDock.splice(runStart, 3);
      break;
    }
    runStart = runEnd;
  }

  const { level: nextLevel, extraSlotActive } = consumeTemporaryExtraSlot(state);
  const allGaragesEmpty = state.garages.every((g) => g.queue.length === 0);
  let status: GameState['status'] = 'playing';
  let lossReason: LossReason | undefined;

  if (
    state.bikes.length === 0 &&
    allGaragesEmpty &&
    resolvedDock.length === 0 &&
    reserve.length === 0
  ) {
    status = 'won';
  } else if (resolvedDock.length >= nextLevel.dockCapacity) {
    status = 'lost';
    lossReason = 'dock_full';
  } else if (state.bikes.length > 0 && reserve.length === 0) {
    const probe: GameState = {
      ...cloneState(state),
      level: nextLevel,
      extraSlotActive,
      dock: resolvedDock,
      reserve,
      status: 'playing',
      moves: state.moves + 1,
    };
    if (!state.bikes.some((b) => canBikeExit(probe, b.id))) {
      status = 'lost';
      lossReason = 'deadlock';
    }
  }

  return {
    nextState: {
      ...cloneState(state),
      level: nextLevel,
      extraSlotActive,
      dock: resolvedDock,
      reserve,
      status,
      lossReason,
      moves: state.moves + 1,
    },
    color,
    insertIndex,
    dockBeforeMatch,
    matched,
  };
}

/**
 * Unlocks a temporary 8th slot in the main dock for the next single bike selection.
 * Can be purchased again whenever the dock is back to 7 slots.
 */
export function unlockExtraDockSlot(state: GameState): GameState | null {
  if (state.extraSlotActive || state.level.dockCapacity >= 8) return null;
  const expandedLevel: LevelData = {
    ...state.level,
    dockCapacity: state.level.dockCapacity + 1,
  };
  return {
    ...cloneState(state),
    level: expandedLevel,
    extraSlotUsed: true,
    extraSlotActive: true,
    status: 'playing',
    lossReason: undefined,
  };
}
