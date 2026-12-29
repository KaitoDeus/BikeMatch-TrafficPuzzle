import type { BoosterKind, PlayerProfile } from './player-profile.ts';
import { getUtcDateKey } from '../core/daily-challenge.ts';

export interface LoginRewardSpec {
  day: number;
  coins: number;
  booster?: { kind: BoosterKind; amount: number };
  fullHearts?: boolean;
  labelKey: string;
  rewardText: string;
}

export const LOGIN_REWARDS: LoginRewardSpec[] = [
  { day: 1, coins: 60, labelKey: 'rewards.day', rewardText: '+60' },
  { day: 2, coins: 80, booster: { kind: 'undo', amount: 1 }, labelKey: 'rewards.day', rewardText: '+80 · 1 Undo' },
  { day: 3, coins: 120, labelKey: 'rewards.day', rewardText: '+120' },
  { day: 4, coins: 100, booster: { kind: 'shuffle', amount: 1 }, labelKey: 'rewards.day', rewardText: '+100 · 1 Shf' },
  { day: 5, coins: 160, fullHearts: true, labelKey: 'rewards.day', rewardText: '+160 · ♥' },
  { day: 6, coins: 180, booster: { kind: 'magnet', amount: 1 }, labelKey: 'rewards.day', rewardText: '+180 · 1 Mag' },
  { day: 7, coins: 350, booster: { kind: 'reserve', amount: 2 }, fullHearts: true, labelKey: 'rewards.day', rewardText: '+350 · ♥' },
];

export type DailyQuestId = 'clear_2' | 'match_10' | 'booster_2';

export interface DailyQuestSpec {
  id: DailyQuestId;
  progressKey: 'clearLevels' | 'matches' | 'useBoosters';
  target: number;
  labelKey: string;
  coins: number;
  booster?: { kind: BoosterKind; amount: number };
}

export const DAILY_QUEST_SPECS: DailyQuestSpec[] = [
  { id: 'clear_2', progressKey: 'clearLevels', target: 2, labelKey: 'rewards.qClear', coins: 120 },
  { id: 'match_10', progressKey: 'matches', target: 10, labelKey: 'rewards.qMatch', coins: 90, booster: { kind: 'undo', amount: 1 } },
  { id: 'booster_2', progressKey: 'useBoosters', target: 2, labelKey: 'rewards.qBooster', coins: 100, booster: { kind: 'shuffle', amount: 1 } },
];

export function computeLevelStars(heartsLeft: number, remainingSec: number): 1 | 2 | 3 {
  if (heartsLeft >= 3 && remainingSec >= 60) return 3;
  if (heartsLeft >= 2) return 2;
  return 1;
}

export function getTotalStars(profile: PlayerProfile): number {
  return Object.values(profile.levelStars ?? {}).reduce((sum, s) => sum + s, 0);
}

export function syncDailyQuestsDate(profile: PlayerProfile, todayKey = getUtcDateKey()): boolean {
  if (profile.dailyQuestsDate === todayKey) return false;
  profile.dailyQuestsDate = todayKey;
  profile.dailyQuestsProgress = { clearLevels: 0, matches: 0, useBoosters: 0 };
  profile.dailyQuestsClaimed = [];
  return true;
}

export function recordDailyQuestProgress(
  profile: PlayerProfile,
  key: 'clearLevels' | 'matches' | 'useBoosters',
  delta = 1,
  todayKey = getUtcDateKey()
): void {
  syncDailyQuestsDate(profile, todayKey);
  profile.dailyQuestsProgress[key] = (profile.dailyQuestsProgress[key] ?? 0) + delta;
}

export function canClaimDailyQuest(
  profile: PlayerProfile,
  questId: DailyQuestId,
  todayKey = getUtcDateKey()
): boolean {
  syncDailyQuestsDate(profile, todayKey);
  if (profile.dailyQuestsClaimed.includes(questId)) return false;
  const spec = DAILY_QUEST_SPECS.find((q) => q.id === questId);
  if (!spec) return false;
  return (profile.dailyQuestsProgress[spec.progressKey] ?? 0) >= spec.target;
}

export function claimDailyQuest(
  profile: PlayerProfile,
  questId: DailyQuestId,
  todayKey = getUtcDateKey()
): { ok: boolean; coins: number } {
  if (!canClaimDailyQuest(profile, questId, todayKey)) return { ok: false, coins: 0 };
  const spec = DAILY_QUEST_SPECS.find((q) => q.id === questId)!;
  profile.dailyQuestsClaimed.push(questId);
  profile.coins += spec.coins;
  if (spec.booster) {
    profile.boosters[spec.booster.kind] =
      (profile.boosters[spec.booster.kind] ?? 0) + spec.booster.amount;
  }
  return { ok: true, coins: spec.coins };
}

export function canClaimLoginReward(profile: PlayerProfile, todayKey = getUtcDateKey()): boolean {
  return profile.loginLastClaimDate !== todayKey;
}

export function getNextLoginDay(profile: PlayerProfile, todayKey = getUtcDateKey()): number {
  if (!profile.loginLastClaimDate) return 1;
  if (profile.loginLastClaimDate === todayKey) {
    return Math.min(7, Math.max(1, profile.loginStreakDay || 1));
  }
  const yesterdayKey = getUtcDateKey(new Date(Date.now() - 86_400_000));
  if (profile.loginLastClaimDate === yesterdayKey) {
    return ((profile.loginStreakDay || 0) % 7) + 1;
  }
  return 1;
}

export function claimLoginReward(
  profile: PlayerProfile,
  todayKey = getUtcDateKey()
): LoginRewardSpec | null {
  if (!canClaimLoginReward(profile, todayKey)) return null;
  const day = getNextLoginDay(profile, todayKey);
  const spec = LOGIN_REWARDS[day - 1] ?? LOGIN_REWARDS[0];
  profile.loginStreakDay = day;
  profile.loginLastClaimDate = todayKey;
  profile.coins += spec.coins;
  if (spec.booster) {
    profile.boosters[spec.booster.kind] =
      (profile.boosters[spec.booster.kind] ?? 0) + spec.booster.amount;
  }
  if (spec.fullHearts) {
    profile.hearts = profile.maxHearts;
    profile.nextHeartAt = null;
  }
  return spec;
}

export function hasUnclaimedRewards(profile: PlayerProfile, todayKey = getUtcDateKey()): boolean {
  if (canClaimLoginReward(profile, todayKey)) return true;
  return DAILY_QUEST_SPECS.some((q) => canClaimDailyQuest(profile, q.id, todayKey));
}

export function formatDailyShareText(
  dateKey: string,
  moves: number,
  stars: 1 | 2 | 3,
  streak: number
): string {
  const starBar = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  return `Bike Match Daily ${dateKey}\n${starBar} · ${moves} moves · 🔥 ${streak}d\nhttps://bikematch-trafficpuzzle.vercel.app/`;
}
