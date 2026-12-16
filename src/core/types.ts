export type Direction = 'up' | 'down' | 'left' | 'right';

export type BikeColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export interface BikeEntity {
  id: string;
  color: BikeColor;
  /** Top-left grid column (0-based) */
  x: number;
  /** Top-left grid row (0-based) */
  y: number;
  /** Length in grid cells along its facing axis (1 or 2) */
  length: number;
  /** Direction the bike exits when tapped */
  direction: Direction;
  /** Carries a golden key that unlocks a locked Garage when this bike exits */
  hasKey?: boolean;
}

export interface ObstacleCell {
  x: number;
  y: number;
}

/**
 * Tunnel / Garage spawner: occupies (x, y) permanently and rolls out queued 1-cell bikes
 * onto the cell directly in front of `direction` whenever that cell becomes empty.
 */
export interface GarageSpawner {
  id: string;
  x: number;
  y: number;
  direction: Direction;
  queue: BikeColor[];
  /** Locked until a bike carrying a key exits the board */
  lockedByKey?: boolean;
}

export type VietnamThemeId = 'hanoi' | 'danang' | 'hue' | 'nhatrang' | 'hcmc' | 'phuquoc';

export interface LevelData {
  id: number;
  name: string;
  city?: string;
  subtitle?: string;
  bgTheme?: VietnamThemeId;
  bgLabel?: string;
  newMechanic?: string;
  description?: string;
  randomGarageQueue?: boolean;
  cols: number;
  rows: number;
  dockCapacity: number;
  obstacles?: ObstacleCell[];
  garages?: GarageSpawner[];
  bikes: BikeEntity[];
}

export type GameStatus = 'playing' | 'won' | 'lost';

export type LossReason = 'dock_full' | 'deadlock' | 'out_of_hearts' | 'timeout';

export interface GameState {
  level: LevelData;
  bikes: BikeEntity[];
  garages: GarageSpawner[];
  dock: BikeColor[];
  /** Dedicated 3-slot reserve bay below the main dock */
  reserve?: BikeColor[];
  /** True once the player has spent Coins to unlock the 8th dock slot on this level */
  extraSlotUsed?: boolean;
  /** True while the temporary 8th slot is active for the next single bike selection */
  extraSlotActive?: boolean;
  status: GameStatus;
  lossReason?: LossReason;
  moves: number;
}

export interface BlockerInfo {
  canExit: boolean;
  /** Free steps before hitting a blocker or leaving the board */
  freeSteps: number;
  blockerCell?: { x: number; y: number };
  blockerBikeId?: string;
  /** Shortest unobstructed cell path to the bottom exit row */
  exitPath?: Array<{ x: number; y: number }>;
}

export interface MagnetOutcome {
  nextState: GameState;
  clearedColor: BikeColor;
  removedBoardBikes: BikeEntity[];
  spawnedBikes: TapOutcome['spawnedBikes'];
}

export interface TapOutcome {
  nextState: GameState;
  tappedBike: BikeEntity;
  insertIndex: number;
  dockBeforeMatch: BikeColor[];
  exitPath?: Array<{ x: number; y: number }>;
  matched?: {
    startIndex: number;
    color: BikeColor;
  };
  unlockedGarages?: Array<{ id: string; x: number; y: number }>;
  spawnedBikes: Array<{
    garageId: string;
    fromX: number;
    fromY: number;
    bike: BikeEntity;
  }>;
}
