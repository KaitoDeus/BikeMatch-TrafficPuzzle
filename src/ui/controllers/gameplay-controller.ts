import type { SoundEffects } from '../../audio/sfx.ts';
import type { GameState, LevelData } from '../../core/types.ts';
import {
  applyMagnet,
  applyReserveTap,
  applyTap,
  cloneState,
  createInitialState,
  findBlocker,
  getRemainingBikeCount,
  shuffleBoardColors,
  stashDockToReserve,
  unlockExtraDockSlot,
} from '../../core/engine.ts';
import { generateDailyChallengeLevel, getUtcDateKey } from '../../core/daily-challenge.ts';
import { isSignalRed } from '../../core/engine.ts';
import { loadLevel } from '../../io/levels.ts';
import { recordLevelAttempt } from '../../services/backend-client.ts';
import { recordDailyQuestProgress } from '../../state/progression.ts';
import type { GameCanvasView } from '../../render/game-view.ts';
import type { BoosterKind, PlayerProfile } from '../../state/player-profile.ts';
import { renderIcon } from '../icons.ts';
import type { ScreenId } from '../navigation.ts';
import { presentEndResultModal } from '../screens/result-modal.ts';
import { BOOSTER_COIN_COST, consumeBoosterOrCoins as spendBoosterOrCoins } from '../screens/shop.ts';
import { cancelWinCelebration, showWinCelebration } from '../screens/win-celebration.ts';

export const MAX_LEVEL_HEARTS = 3;
export const LEVEL_TIME_LIMIT_SEC = 180;
export const EXTRA_SLOT_COIN_COST = 900;

export interface GameplayControllerDeps {
  view: GameCanvasView;
  sfx: SoundEffects;
  profile: PlayerProfile;
  overlay: HTMLDivElement;
  gameplayLevelDisplay: HTMLSpanElement;
  gameplayHeartsEl: HTMLSpanElement;
  gameplayTimerEl: HTMLSpanElement;
  btnUndo: HTMLButtonElement;
  btnShuffle: HTMLButtonElement;
  btnReserve: HTMLButtonElement;
  btnMagnet: HTMLButtonElement;
  getLevelFiles: () => string[];
  getLevelMetas: () => LevelData[];
  getActiveScreen: () => ScreenId;
  isSettingsOpen: () => boolean;
  isTutorialOpen: () => boolean;
  onLevelStartedTutorial: (levelId: number) => void;
  isScooterUnlocked: (unlockLevelIndex: number) => boolean;
  setHomeSelectedLevelIndex: (idx: number) => void;
  switchScreen: (target: ScreenId) => void;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
  showToast: (msg: string) => void;
  persistAndSyncProfile: () => void;
}

export interface GameplayController {
  startLevelByIndex: (index: number, openGameplay?: boolean) => Promise<void>;
  startDailyChallenge: () => void;
  restartCurrentLevel: () => void;
  handleUndo: () => void;
  handleShuffle: () => void;
  handleReserve: () => void;
  handleMagnet: () => void;
  handleBoardTap: (clientX: number, clientY: number) => void;
  handleOverlayPrimary: () => void;
  handleOverlaySecondary: () => void;
  clearPendingModal: () => void;
  syncGameplayHud: () => void;
  getCurrentLevelIndex: () => number;
  getState: () => GameState | null;
}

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

  const formatLevelLabel = (index: number, city?: string): string => {
    const cityLabel = city ? ` · ${city}` : '';
    const compact = window.innerWidth <= 440 || window.innerHeight <= 460;
    return `${compact ? 'L' : 'Level '}${index + 1}${cityLabel}`;
  };

  const syncGameplayHud = (): void => {
    if (!state || !currentLevelData) return;
    if (isDailyMode) {
      gameplayLevelDisplay.textContent = `Daily · ${dailyDateKey.slice(5)}`;
    } else {
      gameplayLevelDisplay.textContent = formatLevelLabel(currentLevelIndex, currentLevelData.city);
    }

    gameplayHeartsEl.innerHTML = `${renderIcon('heart', 14)}<strong>${levelHearts}/${MAX_LEVEL_HEARTS}</strong>`;
    gameplayHeartsEl.classList.toggle('is-danger-pill', levelHearts <= 1);

    const mins = Math.floor(levelRemainingSec / 60);
    const secs = levelRemainingSec % 60;
    gameplayTimerEl.innerHTML = `<strong>${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}</strong>`;
    gameplayTimerEl.classList.toggle('is-danger-pill', levelRemainingSec <= 30);

    btnUndo.disabled = false;
    btnShuffle.disabled = false;
    btnReserve.disabled = false;
    btnMagnet.disabled = false;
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

      const openResult = (skipWinSound = false): void => {
        if (!state || state.status === 'playing') return;
        presentEndResultModal({
          finalState: state,
          profile,
          levelFiles: deps.getLevelFiles(),
          currentLevelIndex,
          undoStackLength: undoStack.length,
          extraSlotCoinCost: EXTRA_SLOT_COIN_COST,
          sfx,
          isScooterUnlocked: deps.isScooterUnlocked,
          isDailyChallenge: isDailyMode,
          dailyDateKey,
          dailyDurationSec: Math.max(1, LEVEL_TIME_LIMIT_SEC - levelRemainingSec),
          heartsLeft: levelHearts,
          remainingSec: levelRemainingSec,
          showToast: deps.showToast,
          skipWinSound,
          onNextLevelSelected: (nextIndex) => deps.setHomeSelectedLevelIndex(nextIndex),
          onWinFireworks: () => view.spawnWinFireworks(),
          persistAndSyncProfile: deps.persistAndSyncProfile,
          setScreensInert: deps.setScreensInert,
        });
      };

      if (state.status === 'won') {
        view.spawnWinFireworks();
        sfx.playWin();
        showWinCelebration({
          levelNumber: currentLevelIndex + 1,
          moves: state.moves,
          durationMs: 2000,
          onComplete: () => openResult(true),
        });
        return;
      }
      openResult(false);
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

  const handleShuffle = (): void => {
    if (!state || state.status !== 'playing' || view.isInputLocked()) return;
    if (getRemainingBikeCount(state) <= 1) return;

    const prev = cloneState(state);
    const shuffled = shuffleBoardColors(state);
    if (!shuffled) return;
    if (!consumeBoosterOrCoins('shuffle', BOOSTER_COIN_COST.shuffle)) return;

    undoStack.push(prev);
    state = shuffled;
    recordDailyQuestProgress(profile, 'useBoosters', 1);
    deps.persistAndSyncProfile();
    view.animateShuffle(state);
    setStatusLine('Shuffled remaining bike colors on the board and tunnels!', 'hint');
    syncGameplayHud();
  };

  const handleReserve = (): void => {
    if (!state || state.status !== 'playing' || view.isInputLocked()) return;
    if (state.dock.length === 0) {
      deps.showToast('Dock is empty!');
      return;
    }
    if ((state.reserve?.length ?? 0) >= 3) {
      deps.showToast('Reserve row is full (3/3)!');
      return;
    }

    const prev = cloneState(state);
    const res = stashDockToReserve(state);
    if (!res) return;
    if (!consumeBoosterOrCoins('reserve', BOOSTER_COIN_COST.reserve)) return;

    undoStack.push(prev);
    btnUndo.classList.remove('pulse-attention');
    state = res.nextState;
    recordDailyQuestProgress(profile, 'useBoosters', 1);
    deps.persistAndSyncProfile();
    view.setState(state, true);
    sfx.playBooster();
    deps.showToast(`Stored ${res.stashedCount} bike(s) in Reserve row!`);
    syncGameplayHud();
  };

  const handleMagnet = (): void => {
    if (!state || state.status !== 'playing' || view.isInputLocked()) return;

    const outcome = applyMagnet(state);
    if (!outcome) return;
    if (!consumeBoosterOrCoins('magnet', BOOSTER_COIN_COST.magnet)) return;

    undoStack = [];
    btnUndo.classList.remove('pulse-attention');
    profile.coins += 15;
    recordDailyQuestProgress(profile, 'useBoosters', 1);
    recordDailyQuestProgress(profile, 'matches', 1);
    deps.persistAndSyncProfile();
    view.animateMagnetOutcome(outcome);
    if (outcome.unlockedGarages && outcome.unlockedGarages.length > 0) sfx.playKeyUnlock();
    if (outcome.revealedBikeIds && outcome.revealedBikeIds.length > 0) sfx.playTarpReveal();
    state = outcome.nextState;
    setStatusLine('Magnet cleared a full color triplet (+15 Coins)!', 'hint');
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
    if (
      state?.status === 'lost' &&
      state.lossReason === 'dock_full' &&
      !state.extraSlotActive &&
      profile.coins >= EXTRA_SLOT_COIN_COST
    ) {
      const expanded = unlockExtraDockSlot(state);
      if (!expanded) return;
      profile.coins -= EXTRA_SLOT_COIN_COST;
      deps.persistAndSyncProfile();
      sfx.playBooster();
      clearPendingModal();
      state = expanded;
      view.setState(state, true);
      syncGameplayHud();
      deps.showToast('Unlocked 8th Dock Slot!');
    } else if (state?.status === 'lost' && undoStack.length > 0) {
      handleUndo();
    } else {
      restartCurrentLevel();
    }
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
