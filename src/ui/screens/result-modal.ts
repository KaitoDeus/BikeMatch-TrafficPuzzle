import type { SoundEffects } from '../../audio/sfx.ts';
import type { GameState } from '../../core/types.ts';
import {
  recordLevelAttempt,
  submitDailyChallengeScore,
  syncProfileToCloud,
  verifyLevelWinWithServer,
} from '../../services/backend-client.ts';
import { getUtcDateKey } from '../../core/daily-challenge.ts';
import {
  computeLevelStars,
  formatDailyShareText,
  recordDailyQuestProgress,
} from '../../state/progression.ts';
import {
  formatHeartCooldown,
  getStreakMultiplier,
  SCOOTER_COLLECTION,
  type PlayerProfile,
} from '../../state/player-profile.ts';
import { t } from '../i18n.ts';
import { renderIcon } from '../icons.ts';

function computeTraceHash(levelFile: string, moves: number, wins: number): string {
  const input = `${levelFile}|${moves}|${wins}|${Date.now()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export interface EndModalRenderDeps {
  finalState: GameState;
  profile: PlayerProfile;
  levelFiles: string[];
  currentLevelIndex: number;
  undoStackLength: number;
  extraSlotCoinCost: number;
  sfx: SoundEffects;
  isScooterUnlocked: (unlockLevelIndex: number) => boolean;
  isDailyChallenge?: boolean;
  dailyDateKey?: string;
  dailyDurationSec?: number;
  heartsLeft?: number;
  remainingSec?: number;
  skipWinSound?: boolean;
  showToast?: (msg: string) => void;
  onNextLevelSelected: (nextIndex: number) => void;
  onWinFireworks?: () => void;
  persistAndSyncProfile: () => void;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
}

export function presentEndResultModal(deps: EndModalRenderDeps): void {
  const {
    finalState,
    profile,
    levelFiles,
    currentLevelIndex,
    undoStackLength,
    extraSlotCoinCost,
    sfx,
    isScooterUnlocked,
    onNextLevelSelected,
    onWinFireworks,
    persistAndSyncProfile,
    setScreensInert,
  } = deps;

  const overlay = document.getElementById('overlay') as HTMLDivElement;
  const overlayBadge = document.getElementById('overlay-badge') as HTMLDivElement;
  const overlayTitle = document.getElementById('overlay-title') as HTMLHeadingElement;
  const overlayMessage = document.getElementById('overlay-message') as HTMLParagraphElement;
  const overlayReward = document.getElementById('overlay-reward') as HTMLDivElement;
  const btnOverlayPrimary = document.getElementById('btn-overlay-primary') as HTMLButtonElement;
  const btnOverlaySecondary = document.getElementById('btn-overlay-secondary') as HTMLButtonElement;

  if (finalState.status === 'won') {
    const earnedStars = computeLevelStars(deps.heartsLeft ?? 3, deps.remainingSec ?? 120);
    const starsMarkup = `<span class="result-stars-row" aria-label="${earnedStars} of 3 stars">${[1, 2, 3]
      .map((n) => renderIcon(n <= earnedStars ? 'star' : 'starEmpty', 22))
      .join('')}</span>`;
    recordDailyQuestProgress(profile, 'clearLevels', 1);

    if (deps.isDailyChallenge) {
      const todayKey = deps.dailyDateKey ?? getUtcDateKey();
      const prevDate = profile.dailyLastCompletedDate;
      const yesterdayKey = getUtcDateKey(new Date(Date.now() - 86_400_000));
      if (prevDate !== todayKey) {
        profile.dailyStreak = prevDate === yesterdayKey ? (profile.dailyStreak ?? 0) + 1 : 1;
        profile.dailyBestStreak = Math.max(profile.dailyBestStreak ?? 0, profile.dailyStreak);
        profile.dailyLastCompletedDate = todayKey;
      }
      const coinGain = 140 + Math.min(100, (profile.dailyStreak ?? 1) * 15);
      profile.coins += coinGain;
      profile.score += 5;
      profile.totalWins = (profile.totalWins ?? 0) + 1;
      persistAndSyncProfile();
      void submitDailyChallengeScore(
        profile,
        todayKey,
        finalState.moves,
        deps.dailyDurationSec ?? Math.max(5, finalState.moves * 3)
      );
      void syncProfileToCloud(profile);
      if (!deps.skipWinSound) sfx.playWin();
      sfx.playStarChime(earnedStars);
      onWinFireworks?.();

      const shareText = formatDailyShareText(
        todayKey,
        finalState.moves,
        earnedStars,
        profile.dailyStreak ?? 1
      );
      overlayBadge.style.display = '';
      overlayBadge.innerHTML = starsMarkup;
      overlayTitle.textContent = 'Daily Challenge Clear!';
      overlayMessage.style.display = '';
      overlayMessage.textContent = `UTC ${todayKey} cleared in ${finalState.moves} moves · Daily Streak: ${profile.dailyStreak}!`;
      overlayReward.innerHTML = `<span class="inline-icon-row">${renderIcon('coin', 16)}<span>+${coinGain} Coins</span></span>`;
      overlayReward.style.display = 'inline-block';
      btnOverlayPrimary.className = 'btn btn-success';
      btnOverlayPrimary.textContent = t('result.backHome');
      btnOverlaySecondary.className = 'btn btn-primary';
      btnOverlaySecondary.innerHTML = `${renderIcon('share', 15)}<span>${t('result.share')}</span>`;
      btnOverlaySecondary.style.display = '';
      btnOverlaySecondary.onclick = () => {
        sfx.playUiClick();
        if (navigator.share) {
          void navigator.share({ title: 'Bike Match Daily', text: shareText }).catch(() => {});
        } else if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(shareText).then(() => {
            deps.showToast?.(t('result.copied'));
          });
        } else {
          deps.showToast?.(t('result.copied'));
        }
      };
      setScreensInert(true, false);
      overlay.classList.remove('hidden');
      btnOverlayPrimary.focus();
      return;
    }

    btnOverlaySecondary.onclick = null;
    const currentFile = levelFiles[currentLevelIndex];
    const prevUnlockedCount = SCOOTER_COLLECTION.filter((c) =>
      isScooterUnlocked(c.unlockLevelIndex)
    ).length;

    profile.totalWins = (profile.totalWins ?? 0) + 1;
    if (currentFile) {
      if (!profile.clearedFiles.includes(currentFile)) {
        if (!(profile.failedFiles ?? []).includes(currentFile)) {
          profile.firstTryWins = (profile.firstTryWins ?? 0) + 1;
        }
        profile.clearedFiles.push(currentFile);
      }
      const prevStars = profile.levelStars?.[currentFile] ?? 0;
      profile.levelStars = {
        ...(profile.levelStars ?? {}),
        [currentFile]: Math.max(prevStars, earnedStars) as 1 | 2 | 3,
      };
    }
    profile.streak += 1;
    profile.bestStreak = Math.max(profile.bestStreak, profile.streak);
    const mult = getStreakMultiplier(profile.streak);
    const baseCoins = 80 + currentLevelIndex * 25;
    const streakBonus = Math.min(150, mult * 10);
    const coinGain = baseCoins + streakBonus;
    profile.coins += coinGain;
    profile.score += 2 + currentLevelIndex;

    const newUnlockedCount = SCOOTER_COLLECTION.filter((c) =>
      isScooterUnlocked(c.unlockLevelIndex)
    ).length;

    if (currentLevelIndex + 1 < levelFiles.length) {
      onNextLevelSelected(currentLevelIndex + 1);
    }
    persistAndSyncProfile();
    if (currentFile) {
      const durationSec = deps.dailyDurationSec ?? Math.max(5, finalState.moves * 3);
      void recordLevelAttempt(
        { levelFile: currentFile, outcome: 'win', moves: finalState.moves, durationSec },
        profile
      );
      void verifyLevelWinWithServer(
        {
          levelFile: currentFile,
          levelIndex: currentLevelIndex,
          moves: finalState.moves,
          durationSec,
          moveTraceHash: computeTraceHash(currentFile, finalState.moves, profile.totalWins),
          firstTry: !(profile.failedFiles ?? []).includes(currentFile),
        },
        profile
      );
    }
    void syncProfileToCloud(profile);
    if (!deps.skipWinSound) {
      sfx.playWin();
    }
    sfx.playStarChime(earnedStars);
    onWinFireworks?.();

    const hasNext = currentLevelIndex + 1 < levelFiles.length;
    overlayBadge.style.display = '';
    overlayBadge.innerHTML = starsMarkup;
    overlayTitle.textContent = hasNext
      ? `Level ${currentLevelIndex + 1} Complete!`
      : `All ${levelFiles.length} Levels Cleared!`;

    const unlockNote =
      newUnlockedCount > prevUnlockedCount ? ' New bike unlocked in your Garage!' : '';
    overlayMessage.style.display = '';
    overlayMessage.textContent = `Traffic cleared in ${finalState.moves} moves!${unlockNote}`;
    overlayReward.innerHTML = `<span class="inline-icon-row">${renderIcon('coin', 16)}<span>+${coinGain} Coins</span></span>`;
    overlayReward.style.display = 'inline-block';

    btnOverlayPrimary.className = 'btn btn-success';
    btnOverlayPrimary.textContent = hasNext ? t('result.nextLevel') : t('result.backHome');
    btnOverlaySecondary.className = 'btn btn-secondary';
    btnOverlaySecondary.textContent = t('result.replay');
    btnOverlaySecondary.style.display = '';
  } else {
    btnOverlaySecondary.onclick = null;
    const failedFile = levelFiles[currentLevelIndex];
    if (
      failedFile &&
      !profile.clearedFiles.includes(failedFile) &&
      !(profile.failedFiles ?? []).includes(failedFile)
    ) {
      profile.failedFiles = [...(profile.failedFiles ?? []), failedFile];
    }
    profile.streak = 0;
    profile.hearts = Math.max(0, profile.hearts - 1);
    if (profile.hearts < profile.maxHearts && !profile.nextHeartAt) {
      profile.nextHeartAt = Date.now() + 30 * 60 * 1000;
    }
    persistAndSyncProfile();
    if (failedFile) {
      void recordLevelAttempt(
        {
          levelFile: failedFile,
          outcome: 'fail',
          moves: finalState.moves,
          durationSec: deps.dailyDurationSec ?? Math.max(1, 180 - (deps.remainingSec ?? 180)),
        },
        profile
      );
    }
    sfx.playLose();

    overlayBadge.style.display = 'none';
    overlayReward.style.display = 'none';

    const cooldownText =
      profile.hearts < profile.maxHearts && profile.nextHeartAt
        ? ` · Next in ${formatHeartCooldown(profile.nextHeartAt)}`
        : '';
    overlayMessage.style.display = '';
    overlayMessage.innerHTML = `<span class="inline-icon-row">${renderIcon('heart', 15)}<span>Hearts Remaining: <strong>${profile.hearts}/${profile.maxHearts}</strong>${cooldownText}</span></span>`;

    const reason = finalState.lossReason;
    if (reason === 'out_of_hearts') {
      overlayTitle.textContent = 'Out of Hearts (0/3)!';
    } else if (reason === 'timeout') {
      overlayTitle.textContent = "Time's Up (03:00)!";
    } else if (reason === 'deadlock') {
      overlayTitle.textContent = 'No Valid Exits!';
    } else {
      overlayTitle.textContent = `Dock Full (${finalState.dock.length}/${finalState.level.dockCapacity})!`;
    }

    btnOverlayPrimary.className = 'btn btn-danger';
    btnOverlayPrimary.innerHTML = `${renderIcon('restart', 16)}<span>Retry Level</span>`;
    if (
      reason === 'dock_full' &&
      !finalState.extraSlotActive &&
      profile.coins >= extraSlotCoinCost
    ) {
      btnOverlaySecondary.className = 'btn btn-primary';
      btnOverlaySecondary.innerHTML = `${renderIcon('coin', 15)}<span>+1 Slot (${extraSlotCoinCost})</span>`;
      btnOverlaySecondary.style.display = '';
    } else if (undoStackLength > 0 && reason !== 'out_of_hearts' && reason !== 'timeout') {
      btnOverlaySecondary.className = 'btn btn-secondary';
      btnOverlaySecondary.innerHTML = `${renderIcon('undo', 16)}<span>Undo 1 Move</span>`;
      btnOverlaySecondary.style.display = '';
    } else {
      btnOverlaySecondary.style.display = 'none';
    }
  }

  setScreensInert(true, false);
  overlay.classList.remove('hidden');
  btnOverlayPrimary.focus();
}
