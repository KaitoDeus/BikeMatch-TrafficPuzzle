import { describe, expect, it } from 'vitest';
import {
  canClaimDailyQuest,
  canClaimLoginReward,
  claimDailyQuest,
  claimLoginReward,
  computeLevelStars,
  formatDailyShareText,
  recordDailyQuestProgress,
  syncDailyQuestsDate,
} from '../../src/state/progression.ts';
import type { PlayerProfile } from '../../src/state/player-profile.ts';
import { setLocale, t } from '../../src/ui/i18n.ts';

function makeProfile(): PlayerProfile {
  return {
    userId: 'u-1',
    authProvider: 'guest',
    linkedEmail: null,
    updatedAt: 0,
    lastSyncedAt: null,
    playerName: 'Tester',
    avatarUrl: null,
    coins: 100,
    hearts: 3,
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
    boosters: { undo: 1, shuffle: 1, reserve: 1, magnet: 1 },
  };
}

describe('Progression: Stars, Login Calendar, Daily Quests, Share & i18n', () => {
  it('scores 1-3 stars from hearts remaining and time left', () => {
    expect(computeLevelStars(3, 120)).toBe(3);
    expect(computeLevelStars(3, 45)).toBe(2);
    expect(computeLevelStars(2, 15)).toBe(2);
    expect(computeLevelStars(1, 150)).toBe(1);
  });

  it('grants 7-day login reward once per UTC day and resets quests on date change', () => {
    const p = makeProfile();
    expect(canClaimLoginReward(p, '2026-12-29')).toBe(true);
    const reward = claimLoginReward(p, '2026-12-29');
    expect(reward?.day).toBe(1);
    expect(p.coins).toBe(160);
    expect(canClaimLoginReward(p, '2026-12-29')).toBe(false);

    recordDailyQuestProgress(p, 'clearLevels', 2, '2026-12-29');
    expect(canClaimDailyQuest(p, 'clear_2', '2026-12-29')).toBe(true);
    const claimed = claimDailyQuest(p, 'clear_2', '2026-12-29');
    expect(claimed).toEqual({ ok: true, coins: 120 });
    expect(canClaimDailyQuest(p, 'clear_2', '2026-12-29')).toBe(false);

    // Next UTC day resets progress
    expect(syncDailyQuestsDate(p, '2026-12-30')).toBe(true);
    expect(p.dailyQuestsProgress.clearLevels).toBe(0);
    expect(p.dailyQuestsClaimed).toEqual([]);
  });

  it('formats Daily Challenge share text and switches EN/VI translations cleanly', () => {
    const txt = formatDailyShareText('2026-12-29', 24, 3, 5);
    expect(txt).toContain('2026-12-29');
    expect(txt).toContain('⭐⭐⭐');
    expect(txt).toContain('24 moves');

    setLocale('vi');
    expect(t('home.level', { n: 5 })).toBe('Màn 5');
    setLocale('en');
    expect(t('home.level', { n: 5 })).toBe('Level 5');
  });
});
