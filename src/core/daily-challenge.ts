import type { BikeColor, BikeEntity, LevelData, VietnamThemeId } from './types.ts';

const ALL_COLORS: BikeColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
const DAILY_THEMES: Array<{ theme: VietnamThemeId; city: string; bgLabel: string }> = [
  { theme: 'hanoi', city: 'Hanoi', bgLabel: 'Hoan Kiem Lake' },
  { theme: 'danang', city: 'Da Nang', bgLabel: 'Dragon Bridge' },
  { theme: 'hue', city: 'Hue', bgLabel: 'Imperial Citadel' },
  { theme: 'hoian', city: 'Hoi An', bgLabel: 'Hoi An Lanterns' },
  { theme: 'sapa', city: 'Sa Pa', bgLabel: 'Sa Pa Terraces' },
  { theme: 'halong', city: 'Ha Long', bgLabel: 'Ha Long Bay' },
  { theme: 'cantho', city: 'Can Tho', bgLabel: 'Can Tho River' },
  { theme: 'dalat', city: 'Da Lat', bgLabel: 'Da Lat Pines' },
  { theme: 'ninhbinh', city: 'Ninh Binh', bgLabel: 'Trang An River' },
  { theme: 'quynhon', city: 'Quy Nhon', bgLabel: 'Ky Co Bay' },
  { theme: 'catba', city: 'Cat Ba', bgLabel: 'Lan Ha Lagoon' },
  { theme: 'condao', city: 'Con Dao', bgLabel: 'Con Dao Island' },
  { theme: 'phongnha', city: 'Phong Nha', bgLabel: 'Phong Nha Gorge' },
];

export function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 123456789;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a deterministic UTC daily puzzle (`6×6`, 24 total bikes = 8 triplets)
 * mixing a locked garage, an alternating traffic signal, and 3 Mystery Bikes.
 */
export function generateDailyChallengeLevel(dateKey = getUtcDateKey()): LevelData {
  const rng = makeRng(hashSeed(`bikematch-daily:${dateKey}`));
  const pick = DAILY_THEMES[Math.floor(rng() * DAILY_THEMES.length)];
  const keyColor = rng() > 0.5 ? 'gold' : 'cyan';

  // Build 24 balanced colors (6 colors -> 2 extra triplets = 8 triplets total)
  const shuffledPalette = [...ALL_COLORS];
  for (let i = shuffledPalette.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledPalette[i], shuffledPalette[j]] = [shuffledPalette[j], shuffledPalette[i]];
  }
  const pool: BikeColor[] = [];
  for (let i = 0; i < 6; i++) {
    const copies = i < 2 ? 6 : 3;
    for (let k = 0; k < copies; k++) pool.push(shuffledPalette[i]);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const g1Queue = pool.splice(0, 3);
  const g2Queue = pool.splice(0, 3);
  const boardPositions: Array<{ x: number; y: number }> = [
    { x: 1, y: 0 }, { x: 4, y: 0 },
    { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }, { x: 5, y: 1 },
    { x: 0, y: 2 }, { x: 1, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 },
    { x: 0, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 5, y: 3 },
    { x: 0, y: 4 }, { x: 1, y: 4 },
  ];

  // Key bike placed in mid-upper row so unlocking g2 feels purposeful
  const keyIdx = 3 + Math.floor(rng() * 4);
  const mysterySet = new Set<number>([0, 1, 2 + Math.floor(rng() * 2)]);

  const bikes: BikeEntity[] = boardPositions.map((pos, idx) => ({
    id: `d${idx + 1}`,
    color: pool[idx],
    x: pos.x,
    y: pos.y,
    length: 1,
    direction: 'down',
    ...(idx === keyIdx ? { hasKey: true, keyColor } : {}),
    ...(mysterySet.has(idx) && idx !== keyIdx ? { hiddenColor: true } : {}),
  }));

  return {
    id: 9000 + (hashSeed(dateKey) % 999),
    name: `Daily Challenge · ${dateKey}`,
    city: `${pick.city} (Daily)`,
    subtitle: `UTC Seed ${dateKey}`,
    bgTheme: pick.theme,
    bgLabel: pick.bgLabel,
    newMechanic: 'Daily Seeded Puzzle',
    description: `Daily puzzle for ${dateKey}: unlock the ${keyColor} garage, time the signal, and uncover mystery bikes!`,
    cols: 6,
    rows: 6,
    dockCapacity: 7,
    obstacles: [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ],
    signals: [{ id: 'ds1', x: 1, y: 3, period: 2, phaseOffset: Math.floor(rng() * 2) * 2 }],
    garages: [
      { id: 'dg1', x: 2, y: 0, direction: 'down', queue: g1Queue },
      { id: 'dg2', x: 3, y: 0, direction: 'down', lockedByKey: true, lockColor: keyColor, queue: g2Queue },
    ],
    bikes,
  };
}
