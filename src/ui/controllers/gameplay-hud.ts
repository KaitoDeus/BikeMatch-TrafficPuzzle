import type { SoundEffects } from '../../audio/sfx.ts';
import { unlockExtraDockSlot } from '../../core/engine.ts';
import type { GameState, LevelData } from '../../core/types.ts';
import type { GameCanvasView } from '../../render/game-view.ts';
import type { PlayerProfile } from '../../state/player-profile.ts';
import { renderIcon } from '../icons.ts';
import type { ScreenId } from '../navigation.ts';
import { presentEndResultModal } from '../screens/result-modal.ts';
import { showWinCelebration } from '../screens/win-celebration.ts';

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

export function formatLevelLabel(index: number, city?: string): string {
  const cityLabel = city ? ` · ${city}` : '';
  const compact = window.innerWidth <= 440 || window.innerHeight <= 460;
  return `${compact ? 'L' : 'Level '}${index + 1}${cityLabel}`;
}

export function updateGameplayHudElements(opts: {
  gameplayLevelDisplay: HTMLSpanElement;
  gameplayHeartsEl: HTMLSpanElement;
  gameplayTimerEl: HTMLSpanElement;
  btnUndo: HTMLButtonElement;
  btnShuffle: HTMLButtonElement;
  btnReserve: HTMLButtonElement;
  btnMagnet: HTMLButtonElement;
  isDailyMode: boolean;
  dailyDateKey: string;
  currentLevelIndex: number;
  city?: string;
  levelHearts: number;
  levelRemainingSec: number;
}): void {
  const {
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
    city,
    levelHearts,
    levelRemainingSec,
  } = opts;

  if (isDailyMode) {
    gameplayLevelDisplay.textContent = `Daily · ${dailyDateKey.slice(5)}`;
  } else {
    gameplayLevelDisplay.textContent = formatLevelLabel(currentLevelIndex, city);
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
}

export function openGameplayEndFlow(opts: {
  state: GameState;
  profile: PlayerProfile;
  levelFiles: string[];
  currentLevelIndex: number;
  undoStackLength: number;
  sfx: SoundEffects;
  view: GameCanvasView;
  isScooterUnlocked: (unlockLevelIndex: number) => boolean;
  isDailyMode: boolean;
  dailyDateKey: string;
  levelHearts: number;
  levelRemainingSec: number;
  showToast: (msg: string) => void;
  onNextLevelSelected: (nextIndex: number) => void;
  persistAndSyncProfile: () => void;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
}): void {
  const openResult = (skipWinSound = false): void => {
    presentEndResultModal({
      finalState: opts.state,
      profile: opts.profile,
      levelFiles: opts.levelFiles,
      currentLevelIndex: opts.currentLevelIndex,
      undoStackLength: opts.undoStackLength,
      extraSlotCoinCost: EXTRA_SLOT_COIN_COST,
      sfx: opts.sfx,
      isScooterUnlocked: opts.isScooterUnlocked,
      isDailyChallenge: opts.isDailyMode,
      dailyDateKey: opts.dailyDateKey,
      dailyDurationSec: Math.max(1, LEVEL_TIME_LIMIT_SEC - opts.levelRemainingSec),
      heartsLeft: opts.levelHearts,
      remainingSec: opts.levelRemainingSec,
      showToast: opts.showToast,
      skipWinSound,
      onNextLevelSelected: opts.onNextLevelSelected,
      onWinFireworks: () => opts.view.spawnWinFireworks(),
      persistAndSyncProfile: opts.persistAndSyncProfile,
      setScreensInert: opts.setScreensInert,
    });
  };

  if (opts.state.status === 'won') {
    opts.view.spawnWinFireworks();
    opts.sfx.playWin();
    showWinCelebration({
      levelNumber: opts.currentLevelIndex + 1,
      moves: opts.state.moves,
      durationMs: 2000,
      onComplete: () => openResult(true),
    });
    return;
  }
  openResult(false);
}

export function resolveOverlaySecondaryAction(opts: {
  state: GameState | null;
  undoCount: number;
  profile: PlayerProfile;
  sfx: SoundEffects;
  view: GameCanvasView;
  clearPendingModal: () => void;
  persistAndSyncProfile: () => void;
  syncGameplayHud: () => void;
  showToast: (msg: string) => void;
  handleUndo: () => void;
  restartCurrentLevel: () => void;
}): GameState | null {
  if (
    opts.state?.status === 'lost' &&
    opts.state.lossReason === 'dock_full' &&
    !opts.state.extraSlotActive &&
    opts.profile.coins >= EXTRA_SLOT_COIN_COST
  ) {
    const expanded = unlockExtraDockSlot(opts.state);
    if (!expanded) return null;
    opts.profile.coins -= EXTRA_SLOT_COIN_COST;
    opts.persistAndSyncProfile();
    opts.sfx.playBooster();
    opts.clearPendingModal();
    opts.view.setState(expanded, true);
    opts.syncGameplayHud();
    opts.showToast('Unlocked 8th Dock Slot!');
    return expanded;
  }
  if (opts.state?.status === 'lost' && opts.undoCount > 0) {
    opts.handleUndo();
  } else {
    opts.restartCurrentLevel();
  }
  return null;
}
