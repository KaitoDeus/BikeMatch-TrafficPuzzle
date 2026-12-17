import type { GameState, LevelData } from './core/types.ts';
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
} from './core/engine.ts';
import { SpriteSheetManager } from './render/spritesheet.ts';
import { GameCanvasView } from './render/game-view.ts';
import { HomeBike3DStage } from './render/home-bike-3d.ts';
import { SoundEffects } from './audio/sfx.ts';
import { loadLevel, loadManifest } from './io/levels.ts';
import {
  getEffectiveNotificationState,
  notifyHeartsFullNow,
  observeBrowserNotificationPermission,
  scheduleHeartFullNotification,
} from './io/notifications.ts';
import {
  formatHeartCooldown,
  getStreakMultiplier,
  loadProfile,
  saveProfile,
  SCOOTER_COLLECTION,
  syncHeartRegen,
  type BoosterKind,
  type PlayerProfile,
} from './state/player-profile.ts';
import { hydrateStaticIcons, renderIcon } from './ui/icons.ts';
import {
  attachTabSwipeGesture,
  mountBottomNavBars,
  TAB_SCREEN_ORDER,
  type ScreenId,
} from './ui/navigation.ts';
import { presentEndResultModal } from './ui/screens/result-modal.ts';
import { captureOAuthSessionFromUrl, subscribeLeaderboardRealtime } from './services/backend-client.ts';
import { cancelWinCelebration, showWinCelebration } from './ui/screens/win-celebration.ts';
import { initProfileModal, renderAvatarMarkup } from './ui/screens/profile-modal.ts';
import { initTutorialController, type TutorialController } from './ui/tutorial.ts';
import { createSettingsController, type SettingsController } from './ui/screens/settings.ts';
import { renderJourneyView } from './ui/screens/journey.ts';
import { BOOSTER_COIN_COST, consumeBoosterOrCoins as spendBoosterOrCoins, handleShopPurchase } from './ui/screens/shop.ts';
import { runRealtimeLoadingBar } from './ui/splash.ts';
import {
  isScooterUnlocked as checkScooterUnlocked,
  renderCollectionView,
  renderLeaderboardView,
  renderStreakView,
  renderTeamsView,
  type LeaderboardTab,
} from './ui/screens/social.ts';

// Core DOM Elements
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const splashStatus = document.getElementById('splash-status') as HTMLSpanElement;
const splashPercent = document.getElementById('splash-percent') as HTMLSpanElement;
const splashBarFill = document.getElementById('splash-bar-fill') as HTMLDivElement;

// Home Elements
const btnOpenStreak = document.getElementById('btn-open-streak') as HTMLButtonElement;
const homeStreakBadge = document.getElementById('home-streak-badge') as HTMLSpanElement;
const homeStreakFill = document.getElementById('home-streak-fill') as HTMLDivElement;
const btnPrevScooter = document.getElementById('btn-prev-scooter') as HTMLButtonElement;
const btnNextScooter = document.getElementById('btn-next-scooter') as HTMLButtonElement;
const home3dCanvas = document.getElementById('home-3d-canvas') as HTMLCanvasElement;
const homeScooterName = document.getElementById('home-scooter-name') as HTMLElement;
const homeScooterTitle = document.getElementById('home-scooter-title') as HTMLSpanElement;
const btnHomePlay = document.getElementById('btn-home-play') as HTMLButtonElement;
const homePlayLabel = document.getElementById('home-play-label') as HTMLSpanElement;

// Gameplay Elements
const gameplayLevelDisplay = document.getElementById('gameplay-level-display') as HTMLSpanElement;
const gameplayHeartsEl = document.getElementById('gameplay-hearts') as HTMLSpanElement;
const gameplayTimerEl = document.getElementById('gameplay-timer') as HTMLSpanElement;

const btnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
const btnShuffle = document.getElementById('btn-shuffle') as HTMLButtonElement;
const btnReserve = document.getElementById('btn-reserve') as HTMLButtonElement;
const btnMagnet = document.getElementById('btn-magnet') as HTMLButtonElement;
const badgeUndo = document.getElementById('badge-undo') as HTMLSpanElement;
const badgeShuffle = document.getElementById('badge-shuffle') as HTMLSpanElement;
const badgeReserve = document.getElementById('badge-reserve') as HTMLSpanElement;
const badgeMagnet = document.getElementById('badge-magnet') as HTMLSpanElement;

// Subpage Elements
const lbPodium = document.getElementById('lb-podium') as HTMLDivElement;
const lbList = document.getElementById('lb-list') as HTMLDivElement;
const teamStatusTitle = document.getElementById('team-status-title') as HTMLHeadingElement;
const teamStatusDesc = document.getElementById('team-status-desc') as HTMLParagraphElement;
const btnTeamGift = document.getElementById('btn-team-gift') as HTMLButtonElement;
const teamsList = document.getElementById('teams-list') as HTMLDivElement;
const collectionGrid = document.getElementById('collection-grid') as HTMLDivElement;
const btnCloseStreak = document.getElementById('btn-close-streak') as HTMLButtonElement;
const streakSummaryText = document.getElementById('streak-summary-text') as HTMLParagraphElement;
const streakTiersRow = document.getElementById('streak-tiers-row') as HTMLDivElement;
const streakRivalsList = document.getElementById('streak-rivals-list') as HTMLDivElement;
const btnStreakPlay = document.getElementById('btn-streak-play') as HTMLButtonElement;
const btnCloseJourney = document.getElementById('btn-close-journey') as HTMLButtonElement;
const journeyList = document.getElementById('journey-list') as HTMLDivElement;

// Win / Loss Result Modal Elements
const overlay = document.getElementById('overlay') as HTMLDivElement;
const btnOverlayPrimary = document.getElementById('btn-overlay-primary') as HTMLButtonElement;
const btnOverlaySecondary = document.getElementById('btn-overlay-secondary') as HTMLButtonElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;

// Services & Runtime State
const sfx = new SoundEffects();
const sprites = new SpriteSheetManager();
const view = new GameCanvasView(canvas, sprites, sfx);
const homeBike3D = new HomeBike3DStage(home3dCanvas);

let profile: PlayerProfile = loadProfile();
let activeScreen: ScreenId = 'splash';
let activeLbTab: LeaderboardTab = 'weekly';
let levelFiles: string[] = [];
let levelMetas: LevelData[] = [];
let currentLevelIndex = 0;
let homeSelectedLevelIndex = 0;
let homeCarouselIndex = 0;
let currentLevelData: LevelData | null = null;
let state: GameState | null = null;
let undoStack: GameState[] = [];
let modalTimeoutId: number | null = null;
let toastTimeoutId: number | null = null;

const MAX_LEVEL_HEARTS = 3;
const LEVEL_TIME_LIMIT_SEC = 180;
const EXTRA_SLOT_COIN_COST = 900;
let levelHearts = MAX_LEVEL_HEARTS;
let levelRemainingSec = LEVEL_TIME_LIMIT_SEC;
let levelTimerIntervalId: number | null = null;
let notificationsEnabled = getEffectiveNotificationState(
  localStorage.getItem('bike_match_notifications') !== '0'
);
let settingsCtrl: SettingsController | null = null;
let tutorialCtrl: TutorialController | null = null;

function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  if (toastTimeoutId !== null) {
    window.clearTimeout(toastTimeoutId);
  }
  toastTimeoutId = window.setTimeout(() => {
    toastEl.classList.add('hidden');
    toastTimeoutId = null;
  }, 2100);
}

function renderBoosterBadge(el: HTMLSpanElement, kind: BoosterKind): void {
  const count = profile.boosters[kind];
  if (count > 0) {
    el.classList.remove('is-coin-cost');
    el.textContent = String(count);
  } else {
    el.classList.add('is-coin-cost');
    el.innerHTML = `${renderIcon('coin', 11)}<span>${BOOSTER_COIN_COST[kind]}</span>`;
  }
}

function updateHeartDisplays(): void {
  const full = profile.hearts >= profile.maxHearts;
  const cdText = formatHeartCooldown(profile.nextHeartAt);

  document.querySelectorAll<HTMLElement>('[data-bind-heart-count]').forEach((el) => {
    el.textContent = String(profile.hearts);
  });
  document.querySelectorAll<HTMLElement>('[data-bind-hearts]').forEach((el) => {
    el.textContent = full ? 'Full' : cdText;
  });

  const shopHeartCd = document.getElementById('shop-heart-cooldown');
  if (shopHeartCd) {
    shopHeartCd.textContent = full
      ? 'Hearts Full (5/5) · 30m/heart'
      : `Next +1 heart in ${cdText}`;
  }
}

function persistAndSyncProfile(): void {
  syncHeartRegen(profile);
  saveProfile(profile);

  document.querySelectorAll<HTMLElement>('[data-bind-coins]').forEach((el) => {
    el.textContent = profile.coins.toLocaleString('en-US');
  });
  updateHeartDisplays();

  renderBoosterBadge(badgeUndo, 'undo');
  renderBoosterBadge(badgeShuffle, 'shuffle');
  renderBoosterBadge(badgeReserve, 'reserve');
  renderBoosterBadge(badgeMagnet, 'magnet');

  const mult = getStreakMultiplier(profile.streak);
  homeStreakBadge.innerHTML = `${renderIcon('flame', 14)}<span>x${mult}</span>`;
  homeStreakBadge.classList.add('inline-icon-row');
  const pct = Math.min(100, Math.max(12, (profile.streak / 5) * 100));
  homeStreakFill.style.width = `${pct}%`;

  const homeScreenEl = document.querySelector<HTMLElement>('.game-screen[data-screen="home"]');
  if (homeScreenEl) {
    homeScreenEl.dataset.homeBg = profile.homeBackdrop || 'hanoi';
  }
  view.setEquippedSkin(profile.equippedScooter);
  void scheduleHeartFullNotification(notificationsEnabled, profile.nextHeartAt);

  const starterBundleBtn = document.querySelector<HTMLButtonElement>('[data-buy-item="starter-bundle"]');
  if (starterBundleBtn) {
    starterBundleBtn.disabled = profile.starterBundlePurchased;
    if (profile.starterBundlePurchased) {
      starterBundleBtn.classList.remove('btn-success');
      starterBundleBtn.classList.add('btn-secondary');
      starterBundleBtn.innerHTML = `${renderIcon('check', 16)}<span>Purchased (1/1)</span>`;
    }
  }

  renderHomeScreen();
  if (activeScreen === 'leaderboard') renderLeaderboard();
  if (activeScreen === 'teams') renderTeams();
  if (activeScreen === 'collection') renderCollection();
  if (activeScreen === 'streak') renderStreakScreen();
  if (activeScreen === 'journey') renderJourneyScreen();
}

let screenSlideTimer: number | null = null;

function clearScreenSlideClasses(sec: HTMLElement): void {
  sec.classList.remove(
    'is-leaving',
    'is-sliding-in',
    'slide-in-right',
    'slide-in-left',
    'leave-to-left',
    'leave-to-right'
  );
}

function switchScreen(target: ScreenId): void {
  const prevScreen = activeScreen;
  activeScreen = target;

  if (screenSlideTimer !== null) {
    window.clearTimeout(screenSlideTimer);
    screenSlideTimer = null;
  }

  const prevTabIdx = TAB_SCREEN_ORDER.indexOf(prevScreen);
  const nextTabIdx = TAB_SCREEN_ORDER.indexOf(target);
  const isTabSlide = prevTabIdx !== -1 && nextTabIdx !== -1 && prevTabIdx !== nextTabIdx;
  const movingRight = nextTabIdx > prevTabIdx;

  document.querySelectorAll<HTMLElement>('.game-screen').forEach((sec) => {
    clearScreenSlideClasses(sec);
    const id = sec.dataset.screen;
    const isTarget = id === target;
    const isPrev = id === prevScreen;

    sec.classList.toggle('is-active', isTarget);

    if (isTabSlide) {
      if (isPrev) {
        sec.classList.add('is-leaving', movingRight ? 'leave-to-left' : 'leave-to-right');
      } else if (isTarget) {
        sec.classList.add('is-sliding-in', movingRight ? 'slide-in-right' : 'slide-in-left');
      }
    }
  });

  if (isTabSlide) {
    screenSlideTimer = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>('.game-screen').forEach((sec) => {
        clearScreenSlideClasses(sec);
      });
      screenSlideTimer = null;
    }, 250);
  }

  if (target === 'gameplay') {
    sfx.setMusicTrack('gameplay');
    requestAnimationFrame(() => {
      view.refreshSize();
    });
  } else if (target === 'home') {
    sfx.setMusicTrack('home');
    renderHomeScreen();
    requestAnimationFrame(() => {
      homeBike3D.refreshSize();
    });
  } else {
    sfx.setMusicTrack('home');
    if (target === 'leaderboard') {
      renderLeaderboard();
    } else if (target === 'teams') {
      renderTeams();
    } else if (target === 'collection') {
      renderCollection();
    } else if (target === 'streak') {
      renderStreakScreen();
    } else if (target === 'journey') {
      renderJourneyScreen();
    }
  }
  syncRenderLoops();
}

function syncRenderLoops(): void {
  const hidden = typeof document !== 'undefined' && document.hidden;
  homeBike3D.setPaused(hidden || activeScreen !== 'home');
  view.setPaused(hidden || activeScreen !== 'gameplay');
}

function isScooterUnlocked(unlockLevelIndex: number): boolean {
  return checkScooterUnlocked(profile, unlockLevelIndex);
}

function getUnlockedHomeBikeIndices(): number[] {
  const indices = SCOOTER_COLLECTION.map((c, idx) =>
    c.unlockLevelIndex === 0 || isScooterUnlocked(c.unlockLevelIndex) ? idx : -1
  ).filter((idx) => idx >= 0);
  return indices.length > 0 ? indices : [0];
}

function renderHomeScreen(): void {
  const unlockedIndices = getUnlockedHomeBikeIndices();
  if (!unlockedIndices.includes(homeCarouselIndex)) {
    homeCarouselIndex = unlockedIndices[0];
  }

  const card = SCOOTER_COLLECTION[homeCarouselIndex] ?? SCOOTER_COLLECTION[0];
  const canCycle = unlockedIndices.length > 1;
  btnPrevScooter.disabled = !canCycle;
  btnNextScooter.disabled = !canCycle;
  btnPrevScooter.style.visibility = canCycle ? 'visible' : 'hidden';
  btnNextScooter.style.visibility = canCycle ? 'visible' : 'hidden';

  homeBike3D.setBikeSpec(card.id, card.id === 'purple');
  homeScooterName.textContent = card.name;
  homeScooterTitle.textContent = card.id === profile.equippedScooter ? 'Equipped' : '';
  homeScooterTitle.style.display = homeScooterTitle.textContent ? '' : 'none';

  const homeAvatarBtn = document.getElementById('btn-open-profile');
  if (homeAvatarBtn) {
    homeAvatarBtn.innerHTML = renderAvatarMarkup(profile.avatarUrl, 42);
  }

  homePlayLabel.textContent = `Level ${homeSelectedLevelIndex + 1}`;
}

function renderJourneyScreen(): void {
  renderJourneyView({
    journeyList,
    levelFiles,
    levelMetas,
    profile,
    homeSelectedLevelIndex,
    sfx,
    persistAndSyncProfile,
    showToast,
    onSelectLevel: (idx) => {
      homeSelectedLevelIndex = idx;
      void startLevelByIndex(idx, true);
    },
  });
}

let unsubscribeLeaderboardRt: (() => void) | null = null;

function renderLeaderboard(): void {
  renderLeaderboardView(profile, activeLbTab, lbPodium, lbList);
  if (!unsubscribeLeaderboardRt) {
    unsubscribeLeaderboardRt = subscribeLeaderboardRealtime(() => {
      if (activeScreen === 'leaderboard') {
        renderLeaderboardView(profile, activeLbTab, lbPodium, lbList);
      }
    });
  }
}

let teamsSearchQuery = '';

function renderTeams(): void {
  renderTeamsView(
    profile,
    sfx,
    teamStatusTitle,
    teamStatusDesc,
    btnTeamGift,
    teamsList,
    showToast,
    persistAndSyncProfile,
    teamsSearchQuery,
    () => void startLevelByIndex(homeSelectedLevelIndex, true)
  );
}

function renderCollection(): void {
  renderCollectionView(
    profile,
    sfx,
    collectionGrid,
    (idx) => {
      homeCarouselIndex = idx;
    },
    showToast,
    persistAndSyncProfile,
    () => void startLevelByIndex(homeSelectedLevelIndex, true)
  );
}

function renderStreakScreen(): void {
  renderStreakView(profile, streakSummaryText, streakTiersRow, streakRivalsList);
}

function setScreensInert(isInert: boolean, hideBackground = isInert): void {
  document.querySelectorAll<HTMLElement>('.game-screen').forEach((sec) => {
    sec.inert = isInert;
    sec.style.visibility = isInert && hideBackground ? 'hidden' : '';
    if (isInert) {
      sec.setAttribute('aria-hidden', 'true');
    } else {
      sec.removeAttribute('aria-hidden');
    }
  });
}

// Gameplay Logic

function clearPendingModal(): void {
  if (modalTimeoutId !== null) {
    window.clearTimeout(modalTimeoutId);
    modalTimeoutId = null;
  }
  cancelWinCelebration();
  overlay.classList.add('hidden');
  if (!settingsCtrl?.isOpen()) {
    setScreensInert(false);
  }
}

function setStatusLine(message: string, tone: 'normal' | 'warn' | 'hint' = 'normal'): void {
  if (tone === 'warn') {
    showToast(message);
  }
}

function syncGameplayHud(): void {
  if (!state || !currentLevelData) return;
  const cityLabel = currentLevelData.city ? ` · ${currentLevelData.city}` : '';
  gameplayLevelDisplay.textContent = `Level ${currentLevelIndex + 1}${cityLabel}`;

  gameplayHeartsEl.innerHTML = `${renderIcon('heart', 14)}<strong>${levelHearts}/${MAX_LEVEL_HEARTS}</strong>`;
  gameplayHeartsEl.classList.toggle('is-danger-pill', levelHearts <= 1);

  const mins = Math.floor(levelRemainingSec / 60);
  const secs = levelRemainingSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  gameplayTimerEl.innerHTML = `<strong>${formatted}</strong>`;
  gameplayTimerEl.classList.toggle('is-danger-pill', levelRemainingSec <= 30);

  // Always keep booster buttons bright and clickable; handlers no-op when inapplicable
  btnUndo.disabled = false;
  btnShuffle.disabled = false;
  btnReserve.disabled = false;
  btnMagnet.disabled = false;
}

function stopLevelTimer(): void {
  if (levelTimerIntervalId !== null) {
    window.clearInterval(levelTimerIntervalId);
    levelTimerIntervalId = null;
  }
}

function startLevelTimer(): void {
  stopLevelTimer();
  levelTimerIntervalId = window.setInterval(() => {
    if (
      activeScreen !== 'gameplay' ||
      !state ||
      state.status !== 'playing' ||
      settingsCtrl?.isOpen() ||
      tutorialCtrl?.isOpen() ||
      !overlay.classList.contains('hidden')
    ) {
      return;
    }
    levelRemainingSec = Math.max(0, levelRemainingSec - 1);
    syncGameplayHud();
    if (levelRemainingSec <= 0) {
      stopLevelTimer();
      state = {
        ...cloneState(state),
        status: 'lost',
        lossReason: 'timeout',
      };
      scheduleEndModal(state);
    }
  }, 1000);
}

function consumeBoosterOrCoins(kind: BoosterKind, fallbackCoinCost: number): boolean {
  return spendBoosterOrCoins(kind, fallbackCoinCost, {
    profile,
    sfx,
    showToast,
    persistAndSyncProfile,
  });
}

function scheduleEndModal(finalState: GameState): void {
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
        levelFiles,
        currentLevelIndex,
        undoStackLength: undoStack.length,
        extraSlotCoinCost: EXTRA_SLOT_COIN_COST,
        sfx,
        isScooterUnlocked,
        skipWinSound,
        onNextLevelSelected: (nextIndex) => {
          homeSelectedLevelIndex = nextIndex;
        },
        onWinFireworks: () => {
          view.spawnWinFireworks();
        },
        persistAndSyncProfile,
        setScreensInert,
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
}

async function startLevelByIndex(index: number, openGameplay = true): Promise<void> {
  if (index < 0 || index >= levelFiles.length) return;
  clearPendingModal();
  btnUndo.classList.remove('pulse-attention');

  currentLevelIndex = index;
  homeSelectedLevelIndex = index;
  const metaCity = levelMetas[index]?.city;
  gameplayLevelDisplay.textContent = `Level ${index + 1}${metaCity ? ` · ${metaCity}` : ''}`;
  sfx.setMusicTrack('gameplay');

  const file = levelFiles[index];
  currentLevelData = await loadLevel(file);
  state = createInitialState(currentLevelData);
  undoStack = [];
  levelHearts = MAX_LEVEL_HEARTS;
  levelRemainingSec = LEVEL_TIME_LIMIT_SEC;
  startLevelTimer();

  if (openGameplay) {
    switchScreen('gameplay');
  }
  view.setState(state, true);
  requestAnimationFrame(() => {
    view.refreshSize();
    if (openGameplay && currentLevelData && state) {
      tutorialCtrl?.onLevelStarted(currentLevelData.id);
    }
  });

  setStatusLine(
    currentLevelData.description ?? 'Tap a bike with a clear exit lane to match 3 of the same color.'
  );
  syncGameplayHud();
}

function restartCurrentLevel(): void {
  if (!currentLevelData) return;
  sfx.playUiClick();
  clearPendingModal();
  btnUndo.classList.remove('pulse-attention');

  state = createInitialState(currentLevelData);
  undoStack = [];
  levelHearts = MAX_LEVEL_HEARTS;
  levelRemainingSec = LEVEL_TIME_LIMIT_SEC;
  startLevelTimer();
  view.setState(state, true);
  if (activeScreen === 'gameplay') {
    tutorialCtrl?.onLevelStarted(currentLevelData.id);
  }
  setStatusLine(
    currentLevelData.description ?? 'Board reset. Tap a bike with a clear exit lane!'
  );
  syncGameplayHud();
}

function handleUndo(): void {
  if (undoStack.length === 0) {
    sfx.playBlocked();
    showToast('Nothing to undo!');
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
}

function handleShuffle(): void {
  if (!state || state.status !== 'playing' || view.isInputLocked()) return;
  if (getRemainingBikeCount(state) <= 1) return;
  if (!consumeBoosterOrCoins('shuffle', BOOSTER_COIN_COST.shuffle)) return;

  const prev = cloneState(state);
  const shuffled = shuffleBoardColors(state);
  if (!shuffled) return;

  undoStack.push(prev);
  state = shuffled;
  view.animateShuffle(state);
  setStatusLine('Shuffled remaining bike colors on the board and tunnels!', 'hint');
  syncGameplayHud();
}

function handleReserve(): void {
  if (!state || state.status !== 'playing' || view.isInputLocked()) return;
  if (state.dock.length === 0) {
    showToast('Dock is empty!');
    return;
  }
  if ((state.reserve?.length ?? 0) >= 3) {
    showToast('Reserve row is full (3/3)!');
    return;
  }
  if (!consumeBoosterOrCoins('reserve', BOOSTER_COIN_COST.reserve)) return;

  const prev = cloneState(state);
  const res = stashDockToReserve(state);
  if (!res) return;

  undoStack.push(prev);
  btnUndo.classList.remove('pulse-attention');
  state = res.nextState;
  view.setState(state, true);
  sfx.playBooster();
  showToast(`Stored ${res.stashedCount} bike(s) in Reserve row!`);
  syncGameplayHud();
}

function handleMagnet(): void {
  if (!state || state.status !== 'playing' || view.isInputLocked()) return;
  if (!consumeBoosterOrCoins('magnet', BOOSTER_COIN_COST.magnet)) return;

  const outcome = applyMagnet(state);
  if (!outcome) return;

  // Lock undo history after Magnet so player cannot revert a cleared triplet
  undoStack = [];
  btnUndo.classList.remove('pulse-attention');
  profile.coins += 15;
  persistAndSyncProfile();

  view.animateMagnetOutcome(outcome);
  state = outcome.nextState;
  setStatusLine('Magnet cleared a full color triplet (+15 Coins)!', 'hint');
  syncGameplayHud();

  if (state.status === 'won' || state.status === 'lost') {
    scheduleEndModal(state);
  }
}

function handleBoardTap(clientX: number, clientY: number): void {
  if (!state || state.status !== 'playing' || view.isInputLocked()) return;
  sfx.unlockFromGesture();

  // Check 3-slot Reserve Row tap first (send stored bike back to main dock)
  const reserveIdx = view.hitTestReserveSlot(clientX, clientY);
  if (reserveIdx !== null) {
    const prevSnapshot = cloneState(state);
    const res = applyReserveTap(state, reserveIdx);
    if (!res) {
      sfx.playBlocked();
      showToast('Main dock is full!');
      return;
    }
    undoStack.push(prevSnapshot);
    btnUndo.classList.remove('pulse-attention');
    state = res.nextState;
    view.setState(state, true);
    if (res.matched) {
      profile.coins += 15;
      persistAndSyncProfile();
      sfx.playMatch();
      showToast('Matched 3 identical bikes (+15 Coins)!');
    } else {
      sfx.playUiClick();
    }
    syncGameplayHud();
    if (state.status === 'won' || state.status === 'lost') {
      scheduleEndModal(state);
    }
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
      state = {
        ...cloneState(state),
        status: 'lost',
        lossReason: 'out_of_hearts',
      };
      scheduleEndModal(state);
    } else {
      showToast(`Lane blocked! ${levelHearts}/${MAX_LEVEL_HEARTS} hearts left`);
    }
    return;
  }

  const prevSnapshot = cloneState(state);
  const outcome = applyTap(state, bikeId);
  if (!outcome) return;

  undoStack.push(prevSnapshot);
  btnUndo.classList.remove('pulse-attention');
  view.animateTapOutcome(outcome);
  state = outcome.nextState;

  if (outcome.matched) {
    profile.coins += 15;
    persistAndSyncProfile();
    setStatusLine('Matched 3 identical bikes (+15 Coins)!', 'hint');
  } else if (outcome.spawnedBikes.length > 0) {
    setStatusLine('A new bike rolled out from the tunnel!', 'normal');
  } else if (currentLevelData?.description) {
    setStatusLine(currentLevelData.description, 'normal');
  }

  syncGameplayHud();

  if (state.status === 'won' || state.status === 'lost') {
    scheduleEndModal(state);
  }
}

function bindEvents(): void {
  // Home Screen
  document.querySelectorAll<HTMLElement>('[data-go-shop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.unlockFromGesture();
      sfx.playUiClick();
      switchScreen('shop');
    });
  });

  btnOpenStreak.addEventListener('click', () => {
    sfx.unlockFromGesture();
    sfx.playUiClick();
    switchScreen('streak');
  });

  btnPrevScooter.addEventListener('click', () => {
    const unlockedIndices = getUnlockedHomeBikeIndices();
    if (unlockedIndices.length <= 1) return;
    sfx.unlockFromGesture();
    sfx.playUiClick();
    const pos = Math.max(0, unlockedIndices.indexOf(homeCarouselIndex));
    homeCarouselIndex = unlockedIndices[(pos - 1 + unlockedIndices.length) % unlockedIndices.length];
    const card = SCOOTER_COLLECTION[homeCarouselIndex];
    profile.equippedScooter = card.id;
    saveProfile(profile);
    renderHomeScreen();
  });

  btnNextScooter.addEventListener('click', () => {
    const unlockedIndices = getUnlockedHomeBikeIndices();
    if (unlockedIndices.length <= 1) return;
    sfx.unlockFromGesture();
    sfx.playUiClick();
    const pos = Math.max(0, unlockedIndices.indexOf(homeCarouselIndex));
    homeCarouselIndex = unlockedIndices[(pos + 1) % unlockedIndices.length];
    const card = SCOOTER_COLLECTION[homeCarouselIndex];
    profile.equippedScooter = card.id;
    saveProfile(profile);
    renderHomeScreen();
  });

  let suppressBikeTap = false;
  home3dCanvas.addEventListener('click', () => {
    if (suppressBikeTap) {
      suppressBikeTap = false;
      return;
    }
    sfx.unlockFromGesture();
    sfx.playUiClick();
    switchScreen('journey');
  });

  btnHomePlay.addEventListener('click', () => {
    sfx.unlockFromGesture();
    sfx.playUiClick();
    void startLevelByIndex(homeSelectedLevelIndex, true);
  });

  // Gameplay Screen
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    handleBoardTap(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const hit = view.hitTestBike(e.clientX, e.clientY);
    view.setHoveredBike(hit);
  });

  canvas.addEventListener('pointerleave', () => {
    view.setHoveredBike(null);
  });

  btnUndo.addEventListener('click', () => handleUndo());
  btnShuffle.addEventListener('click', () => handleShuffle());
  btnReserve.addEventListener('click', () => handleReserve());
  btnMagnet.addEventListener('click', () => handleMagnet());

  // Shop Screen
  document.querySelectorAll<HTMLButtonElement>('[data-buy-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const itemId = btn.dataset.buyItem;
      if (itemId) {
        handleShopPurchase(itemId, {
          profile,
          sfx,
          showToast,
          persistAndSyncProfile,
        });
      }
    });
  });

  // Leaderboard Screen
  document.querySelectorAll<HTMLButtonElement>('[data-lb-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playUiClick();
      const tab = btn.dataset.lbTab as LeaderboardTab | undefined;
      if (tab) {
        activeLbTab = tab;
        renderLeaderboard();
      }
    });
  });

  // Teams Screen
  btnTeamGift.addEventListener('click', () => {
    if (!profile.teamId || profile.teamGiftClaimed) return;
    profile.teamGiftClaimed = true;
    profile.coins += 80;
    profile.hearts = profile.maxHearts;
    sfx.playBooster();
    showToast('Claimed +80 Coins & Full Hearts!');
    persistAndSyncProfile();
  });

  document.getElementById('teams-search-input')?.addEventListener('input', (e) => {
    teamsSearchQuery = (e.target as HTMLInputElement).value;
    renderTeams();
  });

  // Streak & Journey Screens
  btnCloseStreak.addEventListener('click', () => {
    sfx.playUiClick();
    switchScreen('home');
  });

  btnCloseJourney.addEventListener('click', () => {
    sfx.playUiClick();
    switchScreen('home');
  });

  btnStreakPlay.addEventListener('click', () => {
    sfx.playUiClick();
    void startLevelByIndex(homeSelectedLevelIndex, true);
  });

  // Settings Modal & Gameplay Settings Popup
  settingsCtrl = createSettingsController({
    sfx,
    profile,
    getActiveScreen: () => activeScreen,
    getNotificationsEnabled: () => notificationsEnabled,
    setNotificationsEnabled: (enabled) => {
      notificationsEnabled = enabled;
    },
    setScreensInert,
    isOverlayHidden: () => overlay.classList.contains('hidden'),
    showToast,
    onRestart: () => restartCurrentLevel(),
    onQuitToHome: () => {
      tutorialCtrl?.close();
      clearPendingModal();
      switchScreen('home');
    },
    onReplayTutorial: () => {
      tutorialCtrl?.resetForReplay();
      void startLevelByIndex(0, true);
    },
    onEditName: () => {
      const next = window.prompt('Enter your Leaderboard display name:', profile.playerName);
      if (next && next.trim().length > 0) {
        profile.playerName = next.trim().slice(0, 22);
        persistAndSyncProfile();
        showToast(`Updated name: ${profile.playerName}`);
      }
    },
  });

  observeBrowserNotificationPermission((granted) => {
    notificationsEnabled = granted && localStorage.getItem('bike_match_notifications') !== '0';
    settingsCtrl?.updateButtons();
  });

  // Win / Loss Result Modal
  btnOverlayPrimary.addEventListener('click', () => {
    sfx.playUiClick();
    if (state?.status === 'won') {
      if (currentLevelIndex + 1 < levelFiles.length) {
        void startLevelByIndex(currentLevelIndex + 1, true);
      } else {
        clearPendingModal();
        switchScreen('home');
      }
    } else {
      restartCurrentLevel();
    }
  });

  btnOverlaySecondary.addEventListener('click', () => {
    if (
      state?.status === 'lost' &&
      state.lossReason === 'dock_full' &&
      !state.extraSlotActive &&
      profile.coins >= EXTRA_SLOT_COIN_COST
    ) {
      const expanded = unlockExtraDockSlot(state);
      if (!expanded) return;
      profile.coins -= EXTRA_SLOT_COIN_COST;
      persistAndSyncProfile();
      sfx.playBooster();
      clearPendingModal();
      state = expanded;
      view.setState(state, true);
      syncGameplayHud();
      showToast('Unlocked 8th Dock Slot!');
    } else if (state?.status === 'lost' && undoStack.length > 0) {
      handleUndo();
    } else {
      restartCurrentLevel();
    }
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (settingsCtrl?.isOpen()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        settingsCtrl.close();
      }
      return;
    }

    if (!overlay.classList.contains('hidden')) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        btnOverlayPrimary.click();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        restartCurrentLevel();
      }
      return;
    }

    if (activeScreen !== 'gameplay') return;

    if (e.key === 'z' || e.key === 'Z') {
      e.preventDefault();
      handleUndo();
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      handleShuffle();
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      handleReserve();
    } else if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      handleMagnet();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      restartCurrentLevel();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      sfx.toggleMute();
    }
  });

  attachTabSwipeGesture({
    sfx,
    getActiveScreen: () => activeScreen,
    isModalOpen: () =>
      Boolean(settingsCtrl?.isOpen()) ||
      !overlay.classList.contains('hidden') ||
      !(document.getElementById('profile-modal')?.classList.contains('hidden') ?? true),
    onSuppressTap: () => {
      suppressBikeTap = true;
      window.setTimeout(() => {
        suppressBikeTap = false;
      }, 80);
    },
    switchScreen,
  });
}

async function init(): Promise<void> {
  hydrateStaticIcons();
  mountBottomNavBars(sfx, switchScreen);

  const loadPromise = Promise.all([sprites.load(), loadManifest()]).then(async ([, files]) => {
    levelFiles = files;
    levelMetas = await Promise.all(files.map((f) => loadLevel(f)));
  });

  await runRealtimeLoadingBar(loadPromise, splashBarFill, splashPercent, splashStatus);

  // Set initial scooter carousel index to equipped scooter
  const equippedIdx = SCOOTER_COLLECTION.findIndex((c) => c.id === profile.equippedScooter);
  homeCarouselIndex = equippedIdx >= 0 ? equippedIdx : 0;

  // Default Home level selection to first uncleared level
  const firstUncleared = levelFiles.findIndex((f) => !profile.clearedFiles.includes(f));
  homeSelectedLevelIndex = firstUncleared >= 0 ? firstUncleared : 0;

  const profileModal = initProfileModal({
    profile,
    levelFiles,
    sfx,
    persistAndSyncProfile,
    setScreensInert,
    showToast,
  });
  document.getElementById('btn-open-profile')?.addEventListener('click', () => {
    sfx.playUiClick();
    profileModal.open();
  });

  tutorialCtrl = initTutorialController({
    profile,
    sfx,
    sprites,
    persistProfile: () => saveProfile(profile),
  });

  await captureOAuthSessionFromUrl(profile);

  bindEvents();
  persistAndSyncProfile();
  window.setInterval(() => {
    const wasFull = profile.hearts >= profile.maxHearts;
    if (syncHeartRegen(profile)) {
      persistAndSyncProfile();
      if (!wasFull && profile.hearts >= profile.maxHearts) {
        notifyHeartsFullNow(notificationsEnabled, showToast);
      }
    } else {
      updateHeartDisplays();
    }
  }, 1000);
  view.start();
  homeBike3D.start();
  document.addEventListener('visibilitychange', syncRenderLoops);

  if (levelFiles.length > 0) {
    await startLevelByIndex(homeSelectedLevelIndex, false);
  }
  switchScreen('home');
}

void init();
