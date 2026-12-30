import type { GameState, LevelData } from '../../core/types.ts';
import {
  applyReserveTap,
  applyTap,
  cloneState,
  createInitialState,
  findBlocker,
  isSignalRed,
} from '../../core/engine.ts';
import { generateDailyChallengeLevel, getUtcDateKey } from '../../core/daily-challenge.ts';
import { loadLevel } from '../../io/levels.ts';
import { recordLevelAttempt } from '../../services/backend-client.ts';
import { recordDailyQuestProgress } from '../../state/progression.ts';
import type { BoosterKind } from '../../state/player-profile.ts';
import { BOOSTER_COIN_COST, consumeBoosterOrCoins as spendBoosterOrCoins } from '../screens/shop.ts';
import { cancelWinCelebration } from '../screens/win-celebration.ts';
import {
  EXTRA_SLOT_COIN_COST,
  LEVEL_TIME_LIMIT_SEC,
  MAX_LEVEL_HEARTS,
  formatLevelLabel,
  openGameplayEndFlow,
  resolveOverlaySecondaryAction,
  updateGameplayHudElements,
  type GameplayController,
  type GameplayControllerDeps,
} from './gameplay-hud.ts';
import {
  executeMagnetBooster,
  executeReserveBooster,
  executeShuffleBooster,
} from './gameplay-boosters.ts';

export {
  EXTRA_SLOT_COIN_COST,
  LEVEL_TIME_LIMIT_SEC,
  MAX_LEVEL_HEARTS,
  type GameplayController,
  type GameplayControllerDeps,
};

export function createGameplayController(deps: GameplayControllerDeps): GameplayController {
  const {
    view,
    sfx,
    profile,
    overlay,
    gameplayLevelDisplay,
    gameplayHeartsEl,
    gameplayTimerEl,
    btnUndo,
    btnShuffle,
    btnReserve,
    btnMagnet,
  } = deps;

  let currentLevelIndex = 0;
  let currentLevelData: LevelData | null = null;
  let isDailyMode = false;
  let dailyDateKey = getUtcDateKey();
  let state: GameState | null = null;
  let undoStack: GameState[] = [];
  let modalTimeoutId: number | null = null;
  let levelHearts = MAX_LEVEL_HEARTS;
  let levelRemainingSec = LEVEL_TIME_LIMIT_SEC;
  let levelTimerIntervalId: number | null = null;

  const setStatusLine = (message: string, tone: 'normal' | 'warn' | 'hint' = 'normal'): void => {
    if (tone === 'warn') deps.showToast(message);
  };

  const clearPendingModal = (): void => {
    if (modalTimeoutId !== null) {
      window.clearTimeout(modalTimeoutId);
      modalTimeoutId = null;
    }
    cancelWinCelebration();
    overlay.classList.add('hidden');
    if (!deps.isSettingsOpen()) {
      deps.setScreensInert(false);
    }
  };

  const syncGameplayHud = (): void => {
    if (!state || !currentLevelData) return;
    updateGameplayHudElements({
      gameplayLevelDisplay,
      gameplayHeartsEl,
      gameplayTimerEl,
      btnUndo,
      btnShuffle,
      btnReserve,
      btnMagnet,
      isDailyMode,
      dailyDateKey,
      currentLevelIndex,
      city: currentLevelData.city,
      levelHearts,
      levelRemainingSec,
    });
  };

  const stopLevelTimer = (): void => {
    if (levelTimerIntervalId !== null) {
      window.clearInterval(levelTimerIntervalId);
      levelTimerIntervalId = null;
    }
  };

  const scheduleEndModal = (finalState: GameState): void => {
    clearPendingModal();
    const delayMs = finalState.status === 'won' ? 350 : 340;
    modalTimeoutId = window.setTimeout(() => {
      modalTimeoutId = null;
      if (!state || state.status === 'playing') return;
      openGameplayEndFlow({
        state,
        profile,
        levelFiles: deps.getLevelFiles(),
        currentLevelIndex,
        undoStackLength: undoStack.length,
        sfx,
        view,
        isScooterUnlocked: deps.isScooterUnlocked,
        isDailyMode,
        dailyDateKey,
        levelHearts,
        levelRemainingSec,
        showToast: deps.showToast,
        onNextLevelSelected: (nextIndex) => deps.setHomeSelectedLevelIndex(nextIndex),
        persistAndSyncProfile: deps.persistAndSyncProfile,
        setScreensInert: deps.setScreensInert,
      });
    }, delayMs);
  };

  const startLevelTimer = (): void => {
    stopLevelTimer();
    levelTimerIntervalId = window.setInterval(() => {
      if (
        deps.getActiveScreen() !== 'gameplay' ||
        !state ||
        state.status !== 'playing' ||
        deps.isSettingsOpen() ||
        deps.isTutorialOpen() ||
        !overlay.classList.contains('hidden')
      ) {
        return;
      }
      levelRemainingSec = Math.max(0, levelRemainingSec - 1);
      syncGameplayHud();
      if (levelRemainingSec <= 0) {
        stopLevelTimer();
        state = { ...cloneState(state), status: 'lost', lossReason: 'timeout' };
        scheduleEndModal(state);
      }
    }, 1000);
  };

  const consumeBoosterOrCoins = (kind: BoosterKind, fallbackCoinCost: number): boolean =>
    spendBoosterOrCoins(kind, fallbackCoinCost, {
      profile,
      sfx,
      showToast: deps.showToast,
      persistAndSyncProfile: deps.persistAndSyncProfile,
    });

  const startLevelByIndex = async (index: number, openGameplay = true): Promise<void> => {
    const levelFiles = deps.getLevelFiles();
    if (index < 0 || index >= levelFiles.length) return;
    if (openGameplay && profile.hearts <= 0) {
      sfx.playBlocked();
      deps.showToast('Out of hearts! Refill in Shop or wait for regeneration.');
      deps.switchScreen('shop');
      return;
    }
    clearPendingModal();
    btnUndo.classList.remove('pulse-attention');

    currentLevelIndex = index;
    isDailyMode = false;
    deps.setHomeSelectedLevelIndex(index);
    const metaCity = deps.getLevelMetas()[index]?.city;
    gameplayLevelDisplay.textContent = formatLevelLabel(index, metaCity);
    sfx.setMusicTrack('gameplay');

    currentLevelData = await loadLevel(levelFiles[index]);
    state = createInitialState(currentLevelData);
    undoStack = [];
    levelHearts = MAX_LEVEL_HEARTS;
    levelRemainingSec = LEVEL_TIME_LIMIT_SEC;
    startLevelTimer();

    if (openGameplay) deps.switchScreen('gameplay');
    view.setState(state, true);
    requestAnimationFrame(() => {
      view.refreshSize();
      if (openGameplay && currentLevelData && state) {
        deps.onLevelStartedTutorial(currentLevelData.id);
      }
    });

    setStatusLine(
      currentLevelData.description ?? 'Tap a bike with a clear exit lane to match 3 of the same color.'
    );
    syncGameplayHud();
  };

  const startDailyChallenge = (): void => {
    if (profile.hearts <= 0) {
      sfx.playBlocked();
      deps.showToast('Out of hearts! Refill in Shop or wait for regeneration.');
      deps.switchScreen('shop');
      return;
    }
    clearPendingModal();
    btnUndo.classList.remove('pulse-attention');
    isDailyMode = true;
    dailyDateKey = getUtcDateKey();
    currentLevelData = generateDailyChallengeLevel(dailyDateKey);
    state = createInitialState(currentLevelData);
    undoStack = [];
    levelHearts = MAX_LEVEL_HEARTS;
    levelRemainingSec = LEVEL_TIME_LIMIT_SEC;
    sfx.setMusicTrack('gameplay');
    startLevelTimer();
    deps.switchScreen('gameplay');
    view.setState(state, true);
    requestAnimationFrame(() => view.refreshSize());
    setStatusLine(
      currentLevelData.description ?? `UTC Daily Challenge ${dailyDateKey}!`
    );
    syncGameplayHud();
  };

  const restartCurrentLevel = (): void => {
    if (!currentLevelData) return;
    if (profile.hearts <= 0) {
      sfx.playBlocked();
      clearPendingModal();
      deps.showToast('Out of hearts! Refill in Shop or wait for regeneration.');
      deps.switchScreen('shop');
      return;
    }
    if (!isDailyMode && state && state.status === 'playing' && state.moves > 0) {
      const f = deps.getLevelFiles()[currentLevelIndex];
      if (f) {
        void recordLevelAttempt(
          {
            levelFile: f,
            outcome: 'abandon',
            moves: state.moves,
            durationSec: Math.max(1, LEVEL_TIME_LIMIT_SEC - levelRemainingSec),
          },
          profile
        );
      }
    }
    sfx.playUiClick();
    clearPendingModal();
    btnUndo.classList.remove('pulse-attention');

    state = createInitialState(currentLevelData);
    undoStack = [];
    levelHearts = MAX_LEVEL_HEARTS;
    levelRemainingSec = LEVEL_TIME_LIMIT_SEC;
    startLevelTimer();
    view.setState(state, true);
    if (deps.getActiveScreen() === 'gameplay') {
      deps.onLevelStartedTutorial(currentLevelData.id);
    }
    setStatusLine(
      currentLevelData.description ?? 'Board reset. Tap a bike with a clear exit lane!'
    );
    syncGameplayHud();
  };

  const handleUndo = (): void => {
    if (undoStack.length === 0) {
      sfx.playBlocked();
      deps.showToast('Nothing to undo!');
      return;
    }
    if (!consumeBoosterOrCoins('undo', BOOSTER_COIN_COST.undo)) return;

    sfx.playUiClick();
    clearPendingModal();
    btnUndo.classList.remove('pulse-attention');
    state = undoStack.pop()!;
    view.setState(state, true);
    setStatusLine('Undid 1 move. Try a different exit order!', 'normal');
    syncGameplayHud();
  };

  const boosterCtx = () => ({
    state: state!,
    undoStack,
    view,
    sfx,
    profile,
    btnUndo,
    consumeBoosterOrCoins,
    setStatusLine,
    showToast: deps.showToast,
    persistAndSyncProfile: deps.persistAndSyncProfile,
    syncGameplayHud,
    scheduleEndModal,
  });

  const handleShuffle = (): void => {
    if (!state) return;
    const next = executeShuffleBooster(boosterCtx());
    if (!next) return;
    state = next;
    syncGameplayHud();
  };

  const handleReserve = (): void => {
    if (!state) return;
    const next = executeReserveBooster(boosterCtx());
    if (!next) return;
    state = next;
    syncGameplayHud();
  };

  const handleMagnet = (): void => {
    if (!state) return;
    const res = executeMagnetBooster(boosterCtx());
    if (!res) return;
    if (res.clearUndo) undoStack = [];
    state = res.nextState;
    syncGameplayHud();
    if (state.status === 'won' || state.status === 'lost') scheduleEndModal(state);
  };

  const handleBoardTap = (clientX: number, clientY: number): void => {
    if (!state || state.status !== 'playing' || view.isInputLocked()) return;
    sfx.unlockFromGesture();

    const reserveIdx = view.hitTestReserveSlot(clientX, clientY);
    if (reserveIdx !== null) {
      const prevSnapshot = cloneState(state);
      const res = applyReserveTap(state, reserveIdx);
      if (!res) {
        sfx.playBlocked();
        deps.showToast('Main dock is full!');
        return;
      }
      undoStack.push(prevSnapshot);
      btnUndo.classList.remove('pulse-attention');
      state = res.nextState;
      view.setState(state, true);
      if (res.matched) {
        profile.coins += 15;
        recordDailyQuestProgress(profile, 'matches', 1);
        deps.persistAndSyncProfile();
        sfx.playMatch();
        deps.showToast('Matched 3 identical bikes (+15 Coins)!');
      } else {
        sfx.playUiClick();
      }
      syncGameplayHud();
      if (state.status === 'won' || state.status === 'lost') scheduleEndModal(state);
      return;
    }

    const bikeId = view.hitTestBike(clientX, clientY);
    if (!bikeId) return;
    const targetBike = state.bikes.find((b) => b.id === bikeId);
    if (!targetBike) return;

    const blocker = findBlocker(state, bikeId);
    if (!blocker.canExit) {
      view.animateBlockedTap(targetBike, blocker.blockerCell);
      levelHearts = Math.max(0, levelHearts - 1);
      syncGameplayHud();
      if (levelHearts <= 0) {
        state = { ...cloneState(state), status: 'lost', lossReason: 'out_of_hearts' };
        scheduleEndModal(state);
      } else {
        deps.showToast(`Lane blocked! ${levelHearts}/${MAX_LEVEL_HEARTS} hearts left`);
      }
      return;
    }

    const prevSnapshot = cloneState(state);
    const outcome = applyTap(state, bikeId);
    if (!outcome) return;

    undoStack.push(prevSnapshot);
    btnUndo.classList.remove('pulse-attention');
    view.animateTapOutcome(outcome);
    const prevMoves = state.moves;
    state = outcome.nextState;

    if (outcome.unlockedGarages && outcome.unlockedGarages.length > 0) {
      sfx.playKeyUnlock();
    }
    if (outcome.revealedBikeIds && outcome.revealedBikeIds.length > 0) {
      sfx.playTarpReveal();
    }
    const signals = state.level.signals ?? [];
    if (signals.length > 0) {
      const flipped = signals.some((s) => isSignalRed(s, prevMoves) !== isSignalRed(s, state!.moves));
      if (flipped) sfx.playSignalFlip(isSignalRed(signals[0], state.moves));
    }

    if (outcome.matched) {
      profile.coins += 15;
      recordDailyQuestProgress(profile, 'matches', 1);
      deps.persistAndSyncProfile();
      setStatusLine('Matched 3 identical bikes (+15 Coins)!', 'hint');
    } else if (outcome.spawnedBikes.length > 0) {
      setStatusLine('A new bike rolled out from the tunnel!', 'normal');
    } else if (currentLevelData?.description) {
      setStatusLine(currentLevelData.description, 'normal');
    }
    syncGameplayHud();
    if (state.status === 'won' || state.status === 'lost') scheduleEndModal(state);
  };

  const handleOverlayPrimary = (): void => {
    sfx.playUiClick();
    if (state?.status === 'won') {
      if (isDailyMode) {
        clearPendingModal();
        deps.switchScreen('home');
      } else if (currentLevelIndex + 1 < deps.getLevelFiles().length) {
        void startLevelByIndex(currentLevelIndex + 1, true);
      } else {
        clearPendingModal();
        deps.switchScreen('home');
      }
    } else {
      restartCurrentLevel();
    }
  };

  const handleOverlaySecondary = (): void => {
    const expanded = resolveOverlaySecondaryAction({
      state,
      undoCount: undoStack.length,
      profile,
      sfx,
      view,
      clearPendingModal,
      persistAndSyncProfile: deps.persistAndSyncProfile,
      syncGameplayHud,
      showToast: deps.showToast,
      handleUndo,
      restartCurrentLevel,
    });
    if (expanded) state = expanded;
  };

  window.addEventListener('resize', () => {
    if (deps.getActiveScreen() === 'gameplay') syncGameplayHud();
  });

  return {
    startLevelByIndex,
    startDailyChallenge,
    restartCurrentLevel,
    handleUndo,
    handleShuffle,
    handleReserve,
    handleMagnet,
    handleBoardTap,
    handleOverlayPrimary,
    handleOverlaySecondary,
    clearPendingModal,
    syncGameplayHud,
    getCurrentLevelIndex: () => currentLevelIndex,
    getState: () => state,
  };
}
