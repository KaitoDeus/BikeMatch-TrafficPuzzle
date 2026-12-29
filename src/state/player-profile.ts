import type { BikeColor } from '../core/types.ts';

const PROFILE_STORAGE_KEY = 'bike_match_player_profile_v1';

export type BoosterKind = 'undo' | 'shuffle' | 'reserve' | 'magnet';

export interface ScooterCardSpec {
  id: BikeColor;
  name: string;
  unlockLevelIndex: number; // 0 = unlocked from start, 1 = clear Level 1, etc.
  sprite: string;
}

export const SCOOTER_COLLECTION: ScooterCardSpec[] = [
  {
    id: 'blue',
    name: 'Metro Cub 99',
    unlockLevelIndex: 0,
    sprite: './assets/bikes/bike-1cell-blue.png',
  },
  {
    id: 'red',
    name: 'Veloce 155',
    unlockLevelIndex: 1,
    sprite: './assets/bikes/bike-1cell-red.png',
  },
  {
    id: 'green',
    name: 'Apex ZX-10',
    unlockLevelIndex: 2,
    sprite: './assets/bikes/bike-1cell-green.png',
  },
  {
    id: 'yellow',
    name: 'Aero Glide 160',
    unlockLevelIndex: 3,
    sprite: './assets/bikes/bike-1cell-yellow.png',
  },
  {
    id: 'purple',
    name: 'Bella Cargo',
    unlockLevelIndex: 4,
    sprite: './assets/bikes/bike-1cell-purple.png',
  },
  {
    id: 'orange',
    name: 'Torino Cafe',
    unlockLevelIndex: 5,
    sprite: './assets/bikes/bike-1cell-orange.png',
  },
];

export interface TeamSpec {
  id: string;
  name: string;
  motto: string;
  members: number;
  baseScore: number;
  badge: string;
}

export const TEAMS_CATALOG: TeamSpec[] = [
  {
    id: 'saigon-scooters',
    name: 'Saigon Scooters',
    motto: 'Fast lane riders · Daily heart gifts',
    members: 28,
    baseScore: 42,
    badge: '🛵',
  },
  {
    id: 'hanoi-riders',
    name: 'Hanoi Old Quarter',
    motto: 'Steady puzzle solvers · Zero deadlocks',
    members: 24,
    baseScore: 39,
    badge: '🏮',
  },
  {
    id: 'danang-coastal',
    name: 'Danang Coastal',
    motto: 'Weekend Streak Race champions',
    members: 19,
    baseScore: 35,
    badge: '🌊',
  },
  {
    id: 'hue-citadel',
    name: 'Hue Citadel Club',
    motto: 'Barrier maze specialists',
    members: 16,
    baseScore: 31,
    badge: '🏯',
  },
  {
    id: 'nhatrang-bay',
    name: 'Nha Trang Bay',
    motto: 'Coastal cruisers · Friendly daily gifts',
    members: 22,
    baseScore: 33,
    badge: '🏖️',
  },
  {
    id: 'phuquoc-express',
    name: 'Phu Quoc Express',
    motto: 'Island pros · Key Tunnel masters',
    members: 12,
    baseScore: 27,
    badge: '🌴',
  },
];

export type AuthProvider = 'guest' | 'google';

export interface PlayerProfile {
  userId: string;
  authProvider: AuthProvider;
  linkedEmail: string | null;
  updatedAt: number;
  lastSyncedAt: number | null;
  playerName: string;
  avatarUrl: string | null;
  coins: number;
  hearts: number;
  maxHearts: number;
  nextHeartAt: number | null;
  score: number;
  streak: number;
  bestStreak: number;
  claimedStreakTiers: number[];
  clearedFiles: string[];
  failedFiles: string[];
  totalWins: number;
  firstTryWins: number;
  dailyStreak: number;
  dailyBestStreak: number;
  dailyLastCompletedDate: string | null;
  levelStars: Record<string, 1 | 2 | 3>;
  loginStreakDay: number;
  loginLastClaimDate: string | null;
  dailyQuestsDate: string | null;
  dailyQuestsProgress: { clearLevels: number; matches: number; useBoosters: number };
  dailyQuestsClaimed: string[];
  equippedScooter: BikeColor;
  homeBackdrop: string;
  teamId: string | null;
  teamGiftClaimed: boolean;
  clanChestClaimedWeek: string | null;
  starterBundlePurchased: boolean;
  noAdsOwned: boolean;
  tourPassOwned: boolean;
  tutorialCompleted: boolean;
  seenTips: string[];
  boosters: Record<BoosterKind, number>;
}

function generateGuestUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function createDefaultProfile(): PlayerProfile {
  return {
    userId: generateGuestUuid(),
    authProvider: 'guest',
    linkedEmail: null,
    updatedAt: Date.now(),
    lastSyncedAt: null,
    playerName: 'Player One',
    avatarUrl: null,
    coins: 450,
    hearts: 5,
    maxHearts: 5,
    nextHeartAt: null,
    score: 0,
    streak: 0,
    bestStreak: 0,
    claimedStreakTiers: [],
    clearedFiles: [],
    failedFiles: [],
    totalWins: 0,
    firstTryWins: 0,
    dailyStreak: 0,
    dailyBestStreak: 0,
    dailyLastCompletedDate: null,
    levelStars: {},
    loginStreakDay: 0,
    loginLastClaimDate: null,
    dailyQuestsDate: null,
    dailyQuestsProgress: { clearLevels: 0, matches: 0, useBoosters: 0 },
    dailyQuestsClaimed: [],
    equippedScooter: 'blue',
    homeBackdrop: 'hanoi',
    teamId: null,
    teamGiftClaimed: false,
    clanChestClaimedWeek: null,
    starterBundlePurchased: false,
    noAdsOwned: false,
    tourPassOwned: false,
    tutorialCompleted: false,
    seenTips: [],
    boosters: {
      undo: 3,
      shuffle: 2,
      reserve: 3,
      magnet: 2,
    },
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultProfile();
    return {
      ...def,
      ...parsed,
      userId: typeof parsed.userId === 'string' && parsed.userId.length > 0 ? parsed.userId : def.userId,
      authProvider: parsed.authProvider === 'google' ? 'google' : 'guest',
      linkedEmail: typeof parsed.linkedEmail === 'string' ? parsed.linkedEmail : null,
      avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : null,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : def.updatedAt,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
      boosters: {
        ...def.boosters,
        ...(parsed.boosters ?? {}),
      },
      clearedFiles: Array.isArray(parsed.clearedFiles) ? parsed.clearedFiles : [],
      failedFiles: Array.isArray(parsed.failedFiles) ? parsed.failedFiles : [],
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
      firstTryWins: typeof parsed.firstTryWins === 'number' ? parsed.firstTryWins : 0,
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      dailyBestStreak: typeof parsed.dailyBestStreak === 'number' ? parsed.dailyBestStreak : 0,
      dailyLastCompletedDate:
        typeof parsed.dailyLastCompletedDate === 'string' ? parsed.dailyLastCompletedDate : null,
      levelStars:
        parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      loginStreakDay: typeof parsed.loginStreakDay === 'number' ? parsed.loginStreakDay : 0,
      loginLastClaimDate:
        typeof parsed.loginLastClaimDate === 'string' ? parsed.loginLastClaimDate : null,
      dailyQuestsDate:
        typeof parsed.dailyQuestsDate === 'string' ? parsed.dailyQuestsDate : null,
      dailyQuestsProgress: {
        clearLevels: parsed.dailyQuestsProgress?.clearLevels ?? 0,
        matches: parsed.dailyQuestsProgress?.matches ?? 0,
        useBoosters: parsed.dailyQuestsProgress?.useBoosters ?? 0,
      },
      dailyQuestsClaimed: Array.isArray(parsed.dailyQuestsClaimed)
        ? parsed.dailyQuestsClaimed
        : [],
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
      seenTips: Array.isArray(parsed.seenTips) ? parsed.seenTips : [],
      claimedStreakTiers: Array.isArray(parsed.claimedStreakTiers)
        ? parsed.claimedStreakTiers
        : [],
    };
  } catch {
    return createDefaultProfile();
  }
}

export const HEART_REGEN_MS = 30 * 60 * 1000;

export function syncHeartRegen(profile: PlayerProfile, nowMs = Date.now()): boolean {
  let changed = false;
  if (profile.hearts >= profile.maxHearts) {
    if (profile.nextHeartAt !== null) {
      profile.nextHeartAt = null;
      changed = true;
    }
    return changed;
  }

  if (profile.nextHeartAt === null) {
    profile.nextHeartAt = nowMs + HEART_REGEN_MS;
    return true;
  }

  // Clamp legacy 24h cooldown timestamps down to the 30-minute refill window
  if (profile.nextHeartAt > nowMs + HEART_REGEN_MS) {
    profile.nextHeartAt = nowMs + HEART_REGEN_MS;
    changed = true;
  }

  while (
    profile.hearts < profile.maxHearts &&
    profile.nextHeartAt !== null &&
    profile.nextHeartAt <= nowMs
  ) {
    profile.hearts += 1;
    changed = true;
    if (profile.hearts >= profile.maxHearts) {
      profile.nextHeartAt = null;
    } else {
      profile.nextHeartAt += HEART_REGEN_MS;
    }
  }
  return changed;
}

export function formatHeartCooldown(nextHeartAt: number | null, nowMs = Date.now()): string {
  if (nextHeartAt === null) return '00:00';
  const remSec = Math.max(0, Math.ceil((nextHeartAt - nowMs) / 1000));
  const hrs = Math.floor(remSec / 3600);
  const mins = Math.floor((remSec % 3600) / 60);
  const secs = remSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

export function getStreakMultiplier(streak: number): number {
  if (streak >= 5) return 25;
  if (streak >= 4) return 10;
  if (streak >= 3) return 5;
  if (streak >= 2) return 2;
  return 1;
}
