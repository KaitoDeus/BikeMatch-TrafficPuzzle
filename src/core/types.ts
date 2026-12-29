export type Direction = 'up' | 'down' | 'left' | 'right';

export type BikeColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export type KeyColor = 'gold' | 'cyan' | 'ruby';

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
  /** Carries a key that unlocks matching locked Garages when this bike exits */
  hasKey?: boolean;
  /** Key color when using multi-key locks (defaults to 'gold' when hasKey is true) */
  keyColor?: KeyColor;
  /** Starts concealed under a tarp until an adjacent cell clears or its lane opens */
  hiddenColor?: boolean;
  /** Runtime reveal flag for Mystery Bikes */
  revealed?: boolean;
}

export interface ObstacleCell {
  x: number;
  y: number;
}

export interface TrafficSignal {
  id: string;
  x: number;
  y: number;
  /** Number of moves per green/red half-cycle (>= 1) */
  period: number;
  /** Offset added to move count before computing phase */
  phaseOffset?: number;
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
  /** Locked until a bike carrying a matching key exits the board */
  lockedByKey?: boolean;
  /** Lock color when using multi-key locks (defaults to 'gold' when lockedByKey is true) */
  lockColor?: KeyColor;
}

export type VietnamThemeId =
  | 'hanoi'
  | 'danang'
  | 'hue'
  | 'nhatrang'
  | 'hcmc'
  | 'phuquoc'
  | 'hoian'
  | 'sapa'
  | 'halong'
  | 'cantho'
  | 'dalat'
  | 'ninhbinh'
  | 'quynhon'
  | 'catba'
  | 'condao'
  | 'phongnha';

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
  signals?: TrafficSignal[];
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
  unlockedGarages?: Array<{ id: string; x: number; y: number }>;
  revealedBikeIds?: string[];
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
  revealedBikeIds?: string[];
  spawnedBikes: Array<{
    garageId: string;
    fromX: number;
    fromY: number;
    bike: BikeEntity;
  }>;
}
