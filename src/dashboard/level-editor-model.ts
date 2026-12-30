import { getBikeCells } from '../core/engine.ts';
import type { SolveResult } from '../core/solver.ts';
import type {
  BikeColor,
  Direction,
  KeyColor,
  LevelData,
  VietnamThemeId,
} from '../core/types.ts';

export type EditorTool = 'bike' | 'cargo' | 'obstacle' | 'garage' | 'signal' | 'erase';

export const EDITOR_COLORS: BikeColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
export const EDITOR_DIRS: Direction[] = ['up', 'down', 'left', 'right'];
export const EDITOR_THEMES: VietnamThemeId[] = [
  'quynhon', 'catba', 'condao', 'phongnha', 'hanoi', 'danang', 'hue',
  'nhatrang', 'hcmc', 'phuquoc', 'hoian', 'sapa', 'halong', 'cantho', 'dalat', 'ninhbinh',
];
export const DIR_GLYPH: Record<Direction, string> = { up: '↑', down: '↓', left: '←', right: '→' };

export interface LevelEditorSolveSummary {
  errors: string[];
  solve: SolveResult | null;
  randomWinRate: number | null;
}

export interface LevelEditorState {
  level: LevelData;
  tool: EditorTool;
  color: BikeColor;
  direction: Direction;
  keyOption: '' | KeyColor;
  mysteryTarp: boolean;
  signalPeriod: number;
  selectedGarageIdx: number;
  jsonError: string | null;
  result: LevelEditorSolveSummary | null;
  publishing: boolean;
}

export function createSampleLevel26(): LevelData {
  return {
    id: 26,
    name: 'Level 26 · Quy Nhon',
    city: 'Quy Nhon',
    subtitle: 'Eo Gio Coastal Pass',
    bgTheme: 'quynhon',
    bgLabel: 'Eo Gio Cliffs',
    newMechanic: 'Custom Level',
    description: 'Clear the coastal lanes and match 3 bikes of each color.',
    cols: 5,
    rows: 5,
    dockCapacity: 7,
    obstacles: [{ x: 0, y: 0 }, { x: 4, y: 0 }],
    signals: [],
    garages: [],
    bikes: [
      { id: 'b1', color: 'red', x: 1, y: 1, length: 1, direction: 'down' },
      { id: 'b2', color: 'blue', x: 2, y: 1, length: 1, direction: 'down' },
      { id: 'b3', color: 'yellow', x: 3, y: 1, length: 1, direction: 'down' },
      { id: 'b4', color: 'red', x: 1, y: 2, length: 1, direction: 'down' },
      { id: 'b5', color: 'blue', x: 2, y: 2, length: 1, direction: 'down' },
      { id: 'b6', color: 'yellow', x: 3, y: 2, length: 1, direction: 'down' },
      { id: 'b7', color: 'red', x: 1, y: 3, length: 1, direction: 'down' },
      { id: 'b8', color: 'blue', x: 2, y: 3, length: 1, direction: 'down' },
      { id: 'b9', color: 'yellow', x: 3, y: 3, length: 1, direction: 'down' },
    ],
  };
}

export function createEditorState(): LevelEditorState {
  return {
    level: createSampleLevel26(),
    tool: 'bike',
    color: 'red',
    direction: 'down',
    keyOption: '',
    mysteryTarp: false,
    signalPeriod: 2,
    selectedGarageIdx: 0,
    jsonError: null,
    result: null,
    publishing: false,
  };
}

function nextId(prefix: string, items: Array<{ id: string }>): string {
  const used = new Set(items.map((x) => x.id));
  let i = 1;
  while (used.has(`${prefix}${i}`)) i += 1;
  return `${prefix}${i}`;
}

export function clearEditorCell(level: LevelData, x: number, y: number): void {
  level.obstacles = (level.obstacles ?? []).filter((o) => o.x !== x || o.y !== y);
  level.signals = (level.signals ?? []).filter((s) => s.x !== x || s.y !== y);
  level.garages = (level.garages ?? []).filter((g) => g.x !== x || g.y !== y);
  level.bikes = level.bikes.filter((b) => !getBikeCells(b).some((c) => c.x === x && c.y === y));
}

export function applyGridClick(ed: LevelEditorState, x: number, y: number): void {
  const { level, tool } = ed;
  ed.result = null;
  ed.jsonError = null;
  if (tool === 'erase') {
    clearEditorCell(level, x, y);
    return;
  }
  if (tool === 'obstacle') {
    clearEditorCell(level, x, y);
    level.obstacles = [...(level.obstacles ?? []), { x, y }];
    return;
  }
  if (tool === 'signal') {
    clearEditorCell(level, x, y);
    const signals = level.signals ?? [];
    level.signals = [...signals, { id: nextId('s', signals), x, y, period: Math.max(1, ed.signalPeriod) }];
    return;
  }
  if (tool === 'garage') {
    clearEditorCell(level, x, y);
    const garages = level.garages ?? [];
    level.garages = [
      ...garages,
      {
        id: nextId('g', garages),
        x,
        y,
        direction: ed.direction,
        queue: [ed.color],
        ...(ed.keyOption ? { lockedByKey: true, lockColor: ed.keyOption } : {}),
      },
    ];
    ed.selectedGarageIdx = level.garages.length - 1;
    return;
  }
  const isCargo = tool === 'cargo';
  const isHoriz = ed.direction === 'left' || ed.direction === 'right';
  const placeX = isCargo && isHoriz && x >= level.cols - 1 ? Math.max(0, level.cols - 2) : x;
  const placeY = isCargo && !isHoriz && y >= level.rows - 1 ? Math.max(0, level.rows - 2) : y;
  clearEditorCell(level, placeX, placeY);
  if (isCargo) clearEditorCell(level, isHoriz ? placeX + 1 : placeX, isHoriz ? placeY : placeY + 1);
  level.bikes.push({
    id: nextId('b', level.bikes),
    color: ed.color,
    x: placeX,
    y: placeY,
    length: isCargo ? 2 : 1,
    direction: ed.direction,
    ...(ed.keyOption ? { hasKey: true, keyColor: ed.keyOption } : {}),
    ...(ed.mysteryTarp ? { hiddenColor: true } : {}),
  });
}

export function getColorCounts(level: LevelData): Map<BikeColor, number> {
  const counts = new Map<BikeColor, number>();
  for (const b of level.bikes) counts.set(b.color, (counts.get(b.color) ?? 0) + 1);
  for (const g of level.garages ?? []) {
    for (const c of g.queue) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return counts;
}
