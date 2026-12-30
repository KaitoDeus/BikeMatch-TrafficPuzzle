import type { BikeColor, LevelData } from './core/types.ts';
import { SpriteSheetManager } from './render/spritesheet.ts';
import { GameCanvasView } from './render/game-view.ts';
import type { HomeBike3DStage } from './render/home-bike-3d.ts';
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
import { applyStaticTranslations, t } from './ui/i18n.ts';
import { hydrateStaticIcons, renderIcon } from './ui/icons.ts';
import { initRewardsModal, type RewardsModalController } from './ui/screens/rewards-modal.ts';
import { hasUnclaimedRewards } from './state/progression.ts';
import {
  attachTabSwipeGesture,
  mountBottomNavBars,
  TAB_SCREEN_ORDER,
  type ScreenId,
} from './ui/navigation.ts';
import { captureOAuthSessionFromUrl } from './services/backend-client.ts';
import { initProfileModal, renderAvatarMarkup } from './ui/screens/profile-modal.ts';
import { renderProfileStatsGridMarkup } from './ui/screens/profile-markup.ts';
import { initTutorialController, type TutorialController } from './ui/tutorial.ts';
import { createSettingsController, type SettingsController } from './ui/screens/settings.ts';
import { BOOSTER_COIN_COST, handleShopPurchase } from './ui/screens/shop.ts';
import { renderShopCatalogMarkup } from './ui/screens/shop-markup.ts';
import { runRealtimeLoadingBar } from './ui/splash.ts';
import { getUtcDateKey } from './core/daily-challenge.ts';
import { isScooterUnlocked as checkScooterUnlocked, type LeaderboardTab } from './ui/screens/social.ts';
import { createGameplayController, type GameplayController } from './ui/controllers/gameplay-controller.ts';
import { createSocialController } from './ui/controllers/social-controller.ts';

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
const btnHomeDaily = document.getElementById('btn-home-daily') as HTMLButtonElement;
const homeDailyLabel = document.getElementById('home-daily-label') as HTMLSpanElement;
const btnHomeRewards = document.getElementById('btn-home-rewards') as HTMLButtonElement | null;
const rewardsUnclaimedDot = document.getElementById('rewards-unclaimed-dot') as HTMLSpanElement | null;
const btnGameplayMute = document.getElementById('btn-gameplay-mute') as HTMLButtonElement | null;

// Gameplay HUD Elements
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

// Subpage & Modal Elements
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
const overlay = document.getElementById('overlay') as HTMLDivElement;
const btnOverlayPrimary = document.getElementById('btn-overlay-primary') as HTMLButtonElement;
const btnOverlaySecondary = document.getElementById('btn-overlay-secondary') as HTMLButtonElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;

// Services & Runtime State
const sfx = new SoundEffects();
const sprites = new SpriteSheetManager();
const view = new GameCanvasView(canvas, sprites, sfx);
let homeBike3D: HomeBike3DStage | null = null;
let homeBike3DLoading = false;
let pendingHomeBike: { color: BikeColor; isCargo: boolean } = { color: 'blue', isCargo: false };

function ensureHomeBike3D(): void {
  if (homeBike3D || homeBike3DLoading) return;
  homeBike3DLoading = true;
  void import('./render/home-bike-3d.ts')
    .then(({ HomeBike3DStage: Stage }) => {
      homeBike3D = new Stage(home3dCanvas);
      homeBike3D.setBikeSpec(pendingHomeBike.color, pendingHomeBike.isCargo);
      homeBike3D.start();
      syncRenderLoops();
      requestAnimationFrame(() => homeBike3D?.refreshSize());
    })
    .catch(() => {
      homeBike3DLoading = false;
    });
}

const profile: PlayerProfile = loadProfile();
let activeScreen: ScreenId = 'splash';
let levelFiles: string[] = [];
let levelMetas: LevelData[] = [];
let homeSelectedLevelIndex = 0;
let homeCarouselIndex = 0;
let toastTimeoutId: number | null = null;
let screenSlideTimer: number | null = null;
let notificationsEnabled = getEffectiveNotificationState(
  localStorage.getItem('bike_match_notifications') !== '0'
);
let settingsCtrl: SettingsController | null = null;
let tutorialCtrl: TutorialController | null = null;
let rewardsModal: RewardsModalController | null = null;
let gameplay: GameplayController;
let social: ReturnType<typeof createSocialController>;

function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  if (toastTimeoutId !== null) window.clearTimeout(toastTimeoutId);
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

function isScooterUnlocked(unlockLevelIndex: number): boolean {
  return checkScooterUnlocked(profile, unlockLevelIndex);
}

function getUnlockedHomeBikeIndices(): number[] {
  const indices = SCOOTER_COLLECTION.map((c, idx) =>
    c.unlockLevelIndex === 0 || isScooterUnlocked(c.unlockLevelIndex) ? idx : -1
  ).filter((idx) => idx >= 0);
  return indices.length > 0 ? indices : [0];
}

function setScreensInert(isInert: boolean, hideBackground = isInert): void {
  document.querySelectorAll<HTMLElement>('.game-screen').forEach((sec) => {
    sec.inert = isInert;
    sec.style.visibility = isInert && hideBackground ? 'hidden' : '';
    if (isInert) sec.setAttribute('aria-hidden', 'true');
    else sec.removeAttribute('aria-hidden');
  });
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

  pendingHomeBike = { color: card.id, isCargo: card.id === 'purple' };
  homeBike3D?.setBikeSpec(pendingHomeBike.color, pendingHomeBike.isCargo);
  homeScooterName.textContent = card.name;
  homeScooterTitle.textContent = card.id === profile.equippedScooter ? t('home.equipped') : '';
  homeScooterTitle.style.display = homeScooterTitle.textContent ? '' : 'none';

  const homeAvatarBtn = document.getElementById('btn-open-profile');
  if (homeAvatarBtn) {
    homeAvatarBtn.innerHTML = renderAvatarMarkup(profile.avatarUrl, 42);
  }
  homePlayLabel.textContent = t('home.level', { n: homeSelectedLevelIndex + 1 });
  const todayKey = getUtcDateKey();
  const dailyDone = profile.dailyLastCompletedDate === todayKey;
  btnHomeDaily.classList.toggle('is-done', dailyDone);
  homeDailyLabel.textContent = dailyDone
    ? t('home.dailyCleared', { n: profile.dailyStreak })
    : profile.dailyStreak > 0
      ? t('home.dailyStreak', { n: profile.dailyStreak })
      : t('home.daily');
  rewardsUnclaimedDot?.classList.toggle('hidden', !hasUnclaimedRewards(profile, todayKey));
}

function syncQuickMuteButton(): void {
  if (!btnGameplayMute) return;
  const muted = sfx.isMuted();
  btnGameplayMute.setAttribute('aria-pressed', String(muted));
  btnGameplayMute.innerHTML = `<span class="ui-icon">${renderIcon(muted ? 'soundOff' : 'soundOn', 18)}</span>`;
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
  homeStreakFill.style.width = `${Math.min(100, Math.max(12, (profile.streak / 5) * 100))}%`;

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
  if (activeScreen === 'leaderboard') social.renderLeaderboard();
  if (activeScreen === 'teams') social.renderTeams();
  if (activeScreen === 'collection') social.renderCollection();
  if (activeScreen === 'streak') social.renderStreak();
  if (activeScreen === 'journey') social.renderJourney();
}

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

function syncRenderLoops(): void {
  const hidden = typeof document !== 'undefined' && document.hidden;
  homeBike3D?.setPaused(hidden || activeScreen !== 'home');
  view.setPaused(hidden || activeScreen !== 'gameplay');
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
    sec.classList.toggle('is-active', id === target);
    if (isTabSlide) {
      if (id === prevScreen) {
        sec.classList.add('is-leaving', movingRight ? 'leave-to-left' : 'leave-to-right');
      } else if (id === target) {
        sec.classList.add('is-sliding-in', movingRight ? 'slide-in-right' : 'slide-in-left');
      }
    }
  });

  if (isTabSlide) {
    screenSlideTimer = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>('.game-screen').forEach(clearScreenSlideClasses);
      screenSlideTimer = null;
    }, 250);
  }

  if (target === 'gameplay') {
    sfx.setMusicTrack('gameplay');
    requestAnimationFrame(() => view.refreshSize());
  } else if (target === 'home') {
    sfx.setMusicTrack('home');
    renderHomeScreen();
    ensureHomeBike3D();
    requestAnimationFrame(() => homeBike3D?.refreshSize());
  } else {
    sfx.setMusicTrack('home');
    if (target === 'leaderboard') social.renderLeaderboard();
    else if (target === 'teams') social.renderTeams();
    else if (target === 'collection') social.renderCollection();
    else if (target === 'streak') social.renderStreak();
    else if (target === 'journey') social.renderJourney();
  }
  syncRenderLoops();
}

function bindEvents(): void {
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

  const cycleHomeScooter = (delta: number): void => {
    const unlockedIndices = getUnlockedHomeBikeIndices();
    if (unlockedIndices.length <= 1) return;
    sfx.unlockFromGesture();
    sfx.playUiClick();
    const pos = Math.max(0, unlockedIndices.indexOf(homeCarouselIndex));
    homeCarouselIndex = unlockedIndices[(pos + delta + unlockedIndices.length) % unlockedIndices.length];
    profile.equippedScooter = SCOOTER_COLLECTION[homeCarouselIndex].id;
    saveProfile(profile);
    renderHomeScreen();
  };
  btnPrevScooter.addEventListener('click', () => cycleHomeScooter(-1));
  btnNextScooter.addEventListener('click', () => cycleHomeScooter(1));

  let suppressBikeTap = false;
  home3dCanvas.addEventListener('click', () => {
    if (homeBike3D?.consumeWasDragged()) return;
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
    void gameplay.startLevelByIndex(homeSelectedLevelIndex, true);
  });
  btnHomeDaily.addEventListener('click', () => {
    sfx.unlockFromGesture();
    sfx.playUiClick();
    gameplay.startDailyChallenge();
  });
  btnHomeRewards?.addEventListener('click', () => {
    sfx.unlockFromGesture();
    rewardsModal?.open();
  });
  btnGameplayMute?.addEventListener('click', () => {
    sfx.unlockFromGesture();
    const muted = sfx.toggleMute();
    syncQuickMuteButton();
    settingsCtrl?.updateButtons();
    showToast(t(muted ? 'hud.muted' : 'hud.unmuted'));
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    gameplay.handleBoardTap(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    view.setHoveredBike(view.hitTestBike(e.clientX, e.clientY));
  });
  canvas.addEventListener('pointerleave', () => view.setHoveredBike(null));

  btnUndo.addEventListener('click', () => gameplay.handleUndo());
  btnShuffle.addEventListener('click', () => gameplay.handleShuffle());
  btnReserve.addEventListener('click', () => gameplay.handleReserve());
  btnMagnet.addEventListener('click', () => gameplay.handleMagnet());

  document.querySelectorAll<HTMLButtonElement>('[data-buy-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const itemId = btn.dataset.buyItem;
      if (itemId) {
        handleShopPurchase(itemId, { profile, sfx, showToast, persistAndSyncProfile });
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-lb-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playUiClick();
      const tab = btn.dataset.lbTab as LeaderboardTab | undefined;
      if (tab) social.setLbTab(tab);
    });
  });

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
    social.setTeamsSearchQuery((e.target as HTMLInputElement).value);
  });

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
    void gameplay.startLevelByIndex(homeSelectedLevelIndex, true);
  });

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
    onRestart: () => gameplay.restartCurrentLevel(),
    onQuitToHome: () => {
      tutorialCtrl?.close();
      gameplay.clearPendingModal();
      switchScreen('home');
    },
    onReplayTutorial: () => {
      tutorialCtrl?.resetForReplay();
      void gameplay.startLevelByIndex(0, true);
    },
    onLanguageChanged: () => {
      applyStaticTranslations();
      mountBottomNavBars(sfx, switchScreen);
      persistAndSyncProfile();
    },
    onSaveProgress: persistAndSyncProfile,
  });

  observeBrowserNotificationPermission((granted) => {
    notificationsEnabled = granted && localStorage.getItem('bike_match_notifications') !== '0';
    settingsCtrl?.updateButtons();
  });

  btnOverlayPrimary.addEventListener('click', () => gameplay.handleOverlayPrimary());
  btnOverlaySecondary.addEventListener('click', () => gameplay.handleOverlaySecondary());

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
        gameplay.restartCurrentLevel();
      }
      return;
    }
    if (activeScreen !== 'gameplay') return;
    if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); gameplay.handleUndo(); }
    else if (e.key === 's' || e.key === 'S') { e.preventDefault(); gameplay.handleShuffle(); }
    else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); gameplay.handleReserve(); }
    else if (e.key === 'g' || e.key === 'G') { e.preventDefault(); gameplay.handleMagnet(); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); gameplay.restartCurrentLevel(); }
    else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      const muted = sfx.toggleMute();
      syncQuickMuteButton();
      showToast(t(muted ? 'hud.muted' : 'hud.unmuted'));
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
      window.setTimeout(() => { suppressBikeTap = false; }, 80);
    },
    switchScreen,
  });
}

async function init(): Promise<void> {
  const shopContainer = document.getElementById('shop-scroll-container');
  if (shopContainer) shopContainer.innerHTML = renderShopCatalogMarkup();
  const profileGrid = document.getElementById('profile-stats-grid');
  if (profileGrid) profileGrid.innerHTML = renderProfileStatsGridMarkup();

  social = createSocialController({
    profile,
    sfx,
    lbPodium,
    lbList,
    teamStatusTitle,
    teamStatusDesc,
    btnTeamGift,
    teamsList,
    collectionGrid,
    streakSummaryText,
    streakTiersRow,
    streakRivalsList,
    journeyList,
    getActiveScreen: () => activeScreen,
    getLevelFiles: () => levelFiles,
    getLevelMetas: () => levelMetas,
    getHomeSelectedLevelIndex: () => homeSelectedLevelIndex,
    setHomeSelectedLevelIndex: (idx) => { homeSelectedLevelIndex = idx; },
    setHomeCarouselIndex: (idx) => { homeCarouselIndex = idx; },
    onStartLevel: (idx) => void gameplay.startLevelByIndex(idx, true),
    showToast,
    persistAndSyncProfile,
  });

  gameplay = createGameplayController({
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
    getLevelFiles: () => levelFiles,
    getLevelMetas: () => levelMetas,
    getActiveScreen: () => activeScreen,
    isSettingsOpen: () => Boolean(settingsCtrl?.isOpen()),
    isTutorialOpen: () => Boolean(tutorialCtrl?.isOpen()),
    onLevelStartedTutorial: (levelId) => tutorialCtrl?.onLevelStarted(levelId),
    isScooterUnlocked,
    setHomeSelectedLevelIndex: (idx) => { homeSelectedLevelIndex = idx; },
    switchScreen,
    setScreensInert,
    showToast,
    persistAndSyncProfile,
  });

  hydrateStaticIcons();
  applyStaticTranslations();
  mountBottomNavBars(sfx, switchScreen);
  syncQuickMuteButton();

  // Block Splash only on sprites atlas + manifest; warm 25 level JSONs in the background!
  const loadPromise = Promise.all([sprites.load(), loadManifest()]).then(([, files]) => {
    levelFiles = files;
    void Promise.all(files.map((f) => loadLevel(f))).then((metas) => {
      levelMetas = metas;
      if (activeScreen === 'journey') social.renderJourney();
    });
  });
  await runRealtimeLoadingBar(loadPromise, splashBarFill, splashPercent, splashStatus);

  const equippedIdx = SCOOTER_COLLECTION.findIndex((c) => c.id === profile.equippedScooter);
  homeCarouselIndex = equippedIdx >= 0 ? equippedIdx : 0;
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
  rewardsModal = initRewardsModal({
    profile,
    sfx,
    persistAndSyncProfile,
    setScreensInert,
    showToast,
  });

  await captureOAuthSessionFromUrl(profile);
  if (levelFiles.length > 0) {
    await gameplay.startLevelByIndex(homeSelectedLevelIndex, false);
  }
  switchScreen('home');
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
  ensureHomeBike3D();
  const verEl = document.getElementById('app-version-label');
  if (verEl) verEl.textContent = `v${__APP_VERSION__} · ${__GIT_SHA__}`;
  document.addEventListener('visibilitychange', syncRenderLoops);
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

void init();
