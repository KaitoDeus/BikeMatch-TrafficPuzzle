import type {
  BikeColor,
  BikeEntity,
  BlockerInfo,
  Direction,
  GameState,
  GarageSpawner,
  KeyColor,
  LevelData,
  LossReason,
  MagnetOutcome,
  TapOutcome,
  TrafficSignal,
} from './types.ts';

export function getBikeKeyColor(bike: BikeEntity): KeyColor | null {
  if (!bike.hasKey && !bike.keyColor) return null;
  return bike.keyColor ?? 'gold';
}

export function getGarageLockColor(garage: GarageSpawner): KeyColor | null {
  if (!garage.lockedByKey) return null;
  return garage.lockColor ?? 'gold';
}

export function isSignalRed(signal: TrafficSignal, moves: number): boolean {
  const period = Math.max(1, Math.floor(signal.period));
  const phase = moves + (signal.phaseOffset ?? 0);
  return Math.floor(phase / period) % 2 === 1;
}

export function getSignalMovesUntilFlip(signal: TrafficSignal, moves: number): number {
  const period = Math.max(1, Math.floor(signal.period));
  const mod = ((moves + (signal.phaseOffset ?? 0)) % period + period) % period;
  return period - mod;
}

export function isBikeHidden(bike: BikeEntity): boolean {
  return Boolean(bike.hiddenColor && !bike.revealed);
}

function revealEligibleMysteryBikes(
  nextBikes: BikeEntity[],
  vacatedCells: Array<{ x: number; y: number }>,
  probeState: GameState
): string[] {
  const revealedIds: string[] = [];
  for (const bike of nextBikes) {
    if (!isBikeHidden(bike)) continue;
    const cells = getBikeCells(bike);
    const adjacentCleared = vacatedCells.some((vac) =>
      cells.some((c) => Math.abs(c.x - vac.x) + Math.abs(c.y - vac.y) === 1)
    );
    if (adjacentCleared || canBikeExit(probeState, bike.id)) {
      bike.revealed = true;
      revealedIds.push(bike.id);
    }
  }
  return revealedIds;
}

export function getDirectionDelta(direction: Direction): { dx: number; dy: number } {
  switch (direction) {
    case 'up':
      return { dx: 0, dy: -1 };
    case 'down':
      return { dx: 0, dy: 1 };
    case 'left':
      return { dx: -1, dy: 0 };
    case 'right':
      return { dx: 1, dy: 0 };
  }
}

export function cloneState(state: GameState): GameState {
  return {
    level: state.level,
    bikes: state.bikes.map((b) => ({ ...b })),
    garages: state.garages.map((g) => ({ ...g, queue: [...g.queue] })),
    dock: [...state.dock],
    reserve: [...(state.reserve ?? [])],
    extraSlotUsed: state.extraSlotUsed,
    extraSlotActive: state.extraSlotActive,
    status: state.status,
    lossReason: state.lossReason,
    moves: state.moves,
  };
}

export function createInitialState(level: LevelData, seed = Date.now()): GameState {
  const garages = (level.garages ?? []).map((g) => ({ ...g, queue: [...g.queue] }));

  if (level.randomGarageQueue && garages.length > 0) {
    const pool = garages.flatMap((g) => g.queue);
    let rng = (seed >>> 0) || 123456789;
    for (let i = pool.length - 1; i > 0; i--) {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      const j = Math.floor((rng / 0x100000000) * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    let idx = 0;
    for (const g of garages) {
      g.queue = pool.slice(idx, idx + g.queue.length);
      idx += g.queue.length;
    }
  }

  return {
    level,
    bikes: level.bikes.map((b) => ({ ...b })),
    garages,
    dock: [],
    reserve: [],
    extraSlotUsed: false,
    extraSlotActive: false,
    status: 'playing',
    moves: 0,
  };
}

/**
 * Total bikes remaining on the board plus inside garages.
 */
export function getRemainingBikeCount(state: GameState): number {
  let queued = 0;
  for (const g of state.garages) {
    queued += g.queue.length;
  }
  return state.bikes.length + queued;
}

/**
 * Returns the grid cells occupied by a bike.
 */
export function getBikeCells(bike: BikeEntity): Array<{ x: number; y: number }> {
  const cells: Array<{ x: number; y: number }> = [];
  const isHorizontal = bike.direction === 'left' || bike.direction === 'right';
  for (let i = 0; i < bike.length; i++) {
    cells.push({
      x: isHorizontal ? bike.x + i : bike.x,
      y: isHorizontal ? bike.y : bike.y + i,
    });
  }
  return cells;
}

/**
 * Traces the exit lane of `bikeId` and reports either a clear exit or the exact blocking cell/bike.
 */
export function findBlocker(state: GameState, bikeId: string): BlockerInfo {
  const target = state.bikes.find((b) => b.id === bikeId);
  if (!target || state.status !== 'playing') {
    return { canExit: false, freeSteps: 0 };
  }

  const occupied = new Map<string, { bikeId?: string; isRedSignal?: boolean }>();
  for (const obs of state.level.obstacles ?? []) {
    occupied.set(`${obs.x},${obs.y}`, {});
  }
  for (const sig of state.level.signals ?? []) {
    if (isSignalRed(sig, state.moves)) {
      occupied.set(`${sig.x},${sig.y}`, { isRedSignal: true });
    }
  }
  for (const garage of state.garages) {
    occupied.set(`${garage.x},${garage.y}`, {});
  }
  for (const bike of state.bikes) {
    if (bike.id === bikeId) continue;
    for (const cell of getBikeCells(bike)) {
      occupied.set(`${cell.x},${cell.y}`, { bikeId: bike.id });
    }
  }

  const rows = state.level.rows;
  const cols = state.level.cols;
  const startCells = getBikeCells(target);

  // 4-way BFS from every cell occupied by the bike (supports 1-cell and 2-cell Cargo bikes)
  // to any open cell on the bottom exit row (y === rows - 1).
  const dirs: Array<[number, number]> = [
    [0, 1],
    [-1, 0],
    [1, 0],
    [0, -1],
  ];
  const queue: Array<{ x: number; y: number }> = [];
  const parent = new Map<string, string | null>();
  let exitKey: string | null = null;

  for (const cell of startCells) {
    const key = `${cell.x},${cell.y}`;
    if (!parent.has(key)) {
      parent.set(key, null);
      queue.push(cell);
      if (cell.y === rows - 1 && !exitKey) {
        exitKey = key;
      }
    }
  }

  if (!exitKey) {
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const nKey = `${nx},${ny}`;
        if (parent.has(nKey) || occupied.has(nKey)) continue;
        parent.set(nKey, `${cur.x},${cur.y}`);
        if (ny === rows - 1) {
          exitKey = nKey;
          break;
        }
        queue.push({ x: nx, y: ny });
      }
      if (exitKey) break;
    }
  }

  if (exitKey) {
    const path: Array<{ x: number; y: number }> = [];
    let curKey: string | null = exitKey;
    while (curKey) {
      const [px, py] = curKey.split(',').map(Number);
      path.push({ x: px, y: py });
      curKey = parent.get(curKey) ?? null;
    }
    path.reverse();
    return {
      canExit: true,
      freeSteps: path.length,
      exitPath: path,
    };
  }

  // Blocked: report immediate obstacle/bike/red-signal along facing direction or adjacent cell
  const { dx, dy } = getDirectionDelta(target.direction);
  for (const sc of startCells) {
    const bx = sc.x + dx;
    const by = sc.y + dy;
    const directHit = occupied.get(`${bx},${by}`);
    if (directHit) {
      return {
        canExit: false,
        freeSteps: 0,
        blockerCell: { x: bx, y: by },
        blockerBikeId: directHit.bikeId,
      };
    }
  }
  for (const sc of startCells) {
    for (const [ndx, ndy] of dirs) {
      const nx = sc.x + ndx;
      const ny = sc.y + ndy;
      const hit = occupied.get(`${nx},${ny}`);
      if (hit) {
        return {
          canExit: false,
          freeSteps: 0,
          blockerCell: { x: nx, y: ny },
          blockerBikeId: hit.bikeId,
        };
      }
    }
  }
  return { canExit: false, freeSteps: 0 };
}

/**
 * Checks whether a bike has an unobstructed path to exit the board along its direction.
 */
export function canBikeExit(state: GameState, bikeId: string): boolean {
  return findBlocker(state, bikeId).canExit;
}

/**
 * Pure move resolver returning both the next GameState and structured animation events.
 */
export function applyTap(state: GameState, bikeId: string): TapOutcome | null {
  const blocker = findBlocker(state, bikeId);
  if (!blocker.canExit) return null;

  const tapped = state.bikes.find((b) => b.id === bikeId)!;
  const nextBikes = state.bikes.filter((b) => b.id !== bikeId).map((b) => ({ ...b }));
  const nextGarages: GarageSpawner[] = state.garages.map((g) => ({
    ...g,
    queue: [...g.queue],
  }));

  const unlockedGarages: Array<{ id: string; x: number; y: number }> = [];
  const keyColor = getBikeKeyColor(tapped);
  if (keyColor) {
    for (const g of nextGarages) {
      if (g.lockedByKey && getGarageLockColor(g) === keyColor) {
        g.lockedByKey = false;
        unlockedGarages.push({ id: g.id, x: g.x, y: g.y });
      }
    }
  }

  // Build occupied set after tapped bike vacates the board so garages can spawn into freed front cells
  const occupied = new Set<string>();
  for (const obs of state.level.obstacles ?? []) {
    occupied.add(`${obs.x},${obs.y}`);
  }
  for (const sig of state.level.signals ?? []) {
    occupied.add(`${sig.x},${sig.y}`);
  }
  for (const g of nextGarages) {
    occupied.add(`${g.x},${g.y}`);
  }
  for (const b of nextBikes) {
    for (const c of getBikeCells(b)) {
      occupied.add(`${c.x},${c.y}`);
    }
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
      spawnedBikes.push({
        garageId: g.id,
        fromX: g.x,
        fromY: g.y,
        bike: spawned,
      });
    }
  }

  // Insert into dock adjacent to matching color group
  const dockBeforeMatch: BikeColor[] = [...state.dock];
  const sameIndex = dockBeforeMatch.lastIndexOf(tapped.color);
  const insertIndex = sameIndex !== -1 ? sameIndex + 1 : dockBeforeMatch.length;
  dockBeforeMatch.splice(insertIndex, 0, tapped.color);

  // Resolve 3 consecutive matching colors
  const resolvedDock: BikeColor[] = [];
  let matched: TapOutcome['matched'];
  for (let i = 0; i < dockBeforeMatch.length; i++) {
    const color = dockBeforeMatch[i];
    resolvedDock.push(color);
    const len = resolvedDock.length;
    if (
      len >= 3 &&
      resolvedDock[len - 1] === color &&
      resolvedDock[len - 2] === color &&
      resolvedDock[len - 3] === color
    ) {
      if (!matched) {
        matched = { startIndex: len - 3, color };
      }
      resolvedDock.splice(len - 3, 3);
    }
  }

  const currentReserve = [...(state.reserve ?? [])];
  const { level: nextLevel, extraSlotActive } = consumeTemporaryExtraSlot(state);
  const probeForReveal: GameState = {
    level: nextLevel,
    bikes: nextBikes,
    garages: nextGarages,
    dock: resolvedDock,
    reserve: currentReserve,
    status: 'playing',
    moves: state.moves + 1,
  };
  const revealedBikeIds = revealEligibleMysteryBikes(nextBikes, getBikeCells(tapped), probeForReveal);

  const allGaragesEmpty = nextGarages.every((g) => g.queue.length === 0);
  let status: GameState['status'] = 'playing';
  let lossReason: LossReason | undefined;

  if (
    nextBikes.length === 0 &&
    allGaragesEmpty &&
    resolvedDock.length === 0 &&
    currentReserve.length === 0
  ) {
    status = 'won';
  } else if (resolvedDock.length >= nextLevel.dockCapacity) {
    status = 'lost';
    lossReason = 'dock_full';
  } else if (nextBikes.length > 0) {
    const hasAnyExit = nextBikes.some((b) => canBikeExit(probeForReveal, b.id));
    if (!hasAnyExit && currentReserve.length === 0) {
      status = 'lost';
      lossReason = 'deadlock';
    }
  } else if (!allGaragesEmpty || (resolvedDock.length > 0 && currentReserve.length === 0)) {
    status = 'lost';
    lossReason = 'deadlock';
  }

  const nextState: GameState = {
    level: nextLevel,
    bikes: nextBikes,
    garages: nextGarages,
    dock: resolvedDock,
    reserve: currentReserve,
    extraSlotUsed: state.extraSlotUsed,
    extraSlotActive,
    status,
    lossReason,
    moves: state.moves + 1,
  };

  return {
    nextState,
    tappedBike: tapped.hiddenColor ? { ...tapped, revealed: true } : { ...tapped },
    insertIndex,
    dockBeforeMatch,
    exitPath: blocker.exitPath,
    matched,
    unlockedGarages: unlockedGarages.length > 0 ? unlockedGarages : undefined,
    revealedBikeIds: revealedBikeIds.length > 0 ? revealedBikeIds : undefined,
    spawnedBikes,
  };
}

/**
 * Convenience pure transition wrapper returning only the next GameState.
 */
export function tapBike(state: GameState, bikeId: string): GameState | null {
  const outcome = applyTap(state, bikeId);
  return outcome ? outcome.nextState : null;
}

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

  // Choose color with highest presence in dock first (frees dock pressure!), else first board bike color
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

  // Prefer pulling blocked inner bikes of `targetColor` first so Magnet maximally unblocks traffic!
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

  // If Magnet removed key-bearing bikes from the board, unlock matching locked garages!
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

  // Spawn from garages if Magnet vacated any garage mouth cell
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

function consumeTemporaryExtraSlot(state: GameState): {
  level: LevelData;
  extraSlotActive: boolean;
} {
  if (!state.extraSlotActive) {
    return { level: state.level, extraSlotActive: false };
  }
  return {
    level: {
      ...state.level,
      dockCapacity: Math.max(1, state.level.dockCapacity - 1),
    },
    extraSlotActive: false,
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
