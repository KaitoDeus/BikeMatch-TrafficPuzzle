import type { BikeColor } from '../../core/types.ts';
import { getUtcDateKey } from '../../core/daily-challenge.ts';
import { scheduleHeartFullNotification } from '../../io/notifications.ts';
import type { SoundEffects } from '../../audio/sfx.ts';
import type { GameCanvasView } from '../../render/game-view.ts';
import {
  formatHeartCooldown,
  getStreakMultiplier,
  saveProfile,
  SCOOTER_COLLECTION,
  syncHeartRegen,
  type BoosterKind,
  type PlayerProfile,
} from '../../state/player-profile.ts';
import { hasUnclaimedRewards } from '../../state/progression.ts';
import { t } from '../i18n.ts';
import { renderIcon } from '../icons.ts';
import { TAB_SCREEN_ORDER, type ScreenId } from '../navigation.ts';
import { renderAvatarMarkup } from '../screens/profile-modal.ts';
import { BOOSTER_COIN_COST } from '../screens/shop.ts';
import { isScooterUnlocked as checkScooterUnlocked } from '../screens/social.ts';

export interface HomeViewDeps {
  profile: PlayerProfile;
  sfx: SoundEffects;
  view: GameCanvasView;
  btnPrevScooter: HTMLButtonElement;
  btnNextScooter: HTMLButtonElement;
  homeScooterName: HTMLElement;
  homeScooterTitle: HTMLSpanElement;
  homePlayLabel: HTMLSpanElement;
  btnHomeDaily: HTMLButtonElement;
  homeDailyLabel: HTMLSpanElement;
  rewardsUnclaimedDot: HTMLSpanElement | null;
  btnGameplayMute: HTMLButtonElement | null;
  homeStreakBadge: HTMLSpanElement;
  homeStreakFill: HTMLDivElement;
  badgeUndo: HTMLSpanElement;
  badgeShuffle: HTMLSpanElement;
  badgeReserve: HTMLSpanElement;
  badgeMagnet: HTMLSpanElement;
  getActiveScreen: () => ScreenId;
  setActiveScreen: (next: ScreenId) => void;
  getHomeSelectedLevelIndex: () => number;
  getHomeCarouselIndex: () => number;
  setHomeCarouselIndex: (idx: number) => void;
  getNotificationsEnabled: () => boolean;
  onBikeSpecChanged: (color: BikeColor, isCargo: boolean) => void;
  ensureHomeBike3D: () => void;
  refreshHomeBike3DSize: () => void;
  syncRenderLoops: () => void;
  onRenderSocial: (screen: ScreenId) => void;
}

export function setScreensInert(isInert: boolean, hideBackground = isInert): void {
  document.querySelectorAll<HTMLElement>('.game-screen').forEach((sec) => {
    sec.inert = isInert;
    sec.style.visibility = isInert && hideBackground ? 'hidden' : '';
    if (isInert) sec.setAttribute('aria-hidden', 'true');
    else sec.removeAttribute('aria-hidden');
  });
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

export function createHomeViewController(deps: HomeViewDeps) {
  const { profile, sfx, view } = deps;
  let screenSlideTimer: number | null = null;

  const isScooterUnlocked = (unlockLevelIndex: number): boolean =>
    checkScooterUnlocked(profile, unlockLevelIndex);

  const getUnlockedHomeBikeIndices = (): number[] => {
    const indices = SCOOTER_COLLECTION.map((c, idx) =>
      c.unlockLevelIndex === 0 || isScooterUnlocked(c.unlockLevelIndex) ? idx : -1
    ).filter((idx) => idx >= 0);
    return indices.length > 0 ? indices : [0];
  };

  const renderBoosterBadge = (el: HTMLSpanElement, kind: BoosterKind): void => {
    const count = profile.boosters[kind];
    if (count > 0) {
      el.classList.remove('is-coin-cost');
      el.textContent = String(count);
    } else {
      el.classList.add('is-coin-cost');
      el.innerHTML = `${renderIcon('coin', 11)}<span>${BOOSTER_COIN_COST[kind]}</span>`;
    }
  };

  const updateHeartDisplays = (): void => {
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
  };

  const renderHomeScreen = (): void => {
    const unlockedIndices = getUnlockedHomeBikeIndices();
    let idx = deps.getHomeCarouselIndex();
    if (!unlockedIndices.includes(idx)) {
      idx = unlockedIndices[0];
      deps.setHomeCarouselIndex(idx);
    }

    const card = SCOOTER_COLLECTION[idx] ?? SCOOTER_COLLECTION[0];
    const canCycle = unlockedIndices.length > 1;
    deps.btnPrevScooter.disabled = !canCycle;
    deps.btnNextScooter.disabled = !canCycle;
    deps.btnPrevScooter.style.visibility = canCycle ? 'visible' : 'hidden';
    deps.btnNextScooter.style.visibility = canCycle ? 'visible' : 'hidden';

    deps.onBikeSpecChanged(card.id, card.id === 'purple');
    deps.homeScooterName.textContent = card.name;
    deps.homeScooterTitle.textContent = card.id === profile.equippedScooter ? t('home.equipped') : '';
    deps.homeScooterTitle.style.display = deps.homeScooterTitle.textContent ? '' : 'none';

    const homeAvatarBtn = document.getElementById('btn-open-profile');
    if (homeAvatarBtn) {
      homeAvatarBtn.innerHTML = renderAvatarMarkup(profile.avatarUrl, 42);
    }
    deps.homePlayLabel.textContent = t('home.level', { n: deps.getHomeSelectedLevelIndex() + 1 });
    const todayKey = getUtcDateKey();
    const dailyDone = profile.dailyLastCompletedDate === todayKey;
    deps.btnHomeDaily.classList.toggle('is-done', dailyDone);
    deps.homeDailyLabel.textContent = dailyDone
      ? t('home.dailyCleared', { n: profile.dailyStreak })
      : profile.dailyStreak > 0
        ? t('home.dailyStreak', { n: profile.dailyStreak })
        : t('home.daily');
    deps.rewardsUnclaimedDot?.classList.toggle('hidden', !hasUnclaimedRewards(profile, todayKey));
  };

  const syncQuickMuteButton = (): void => {
    if (!deps.btnGameplayMute) return;
    const muted = sfx.isMuted();
    deps.btnGameplayMute.setAttribute('aria-pressed', String(muted));
    deps.btnGameplayMute.innerHTML = `<span class="ui-icon">${renderIcon(muted ? 'soundOff' : 'soundOn', 18)}</span>`;
  };

  const persistAndSyncProfile = (): void => {
    syncHeartRegen(profile);
    saveProfile(profile);

    document.querySelectorAll<HTMLElement>('[data-bind-coins]').forEach((el) => {
      el.textContent = profile.coins.toLocaleString('en-US');
    });
    updateHeartDisplays();

    renderBoosterBadge(deps.badgeUndo, 'undo');
    renderBoosterBadge(deps.badgeShuffle, 'shuffle');
    renderBoosterBadge(deps.badgeReserve, 'reserve');
    renderBoosterBadge(deps.badgeMagnet, 'magnet');

    const mult = getStreakMultiplier(profile.streak);
    deps.homeStreakBadge.innerHTML = `${renderIcon('flame', 14)}<span>x${mult}</span>`;
    deps.homeStreakBadge.classList.add('inline-icon-row');
    deps.homeStreakFill.style.width = `${Math.min(100, Math.max(12, (profile.streak / 5) * 100))}%`;

    const homeScreenEl = document.querySelector<HTMLElement>('.game-screen[data-screen="home"]');
    if (homeScreenEl) {
      homeScreenEl.dataset.homeBg = profile.homeBackdrop || 'hanoi';
    }
    view.setEquippedSkin(profile.equippedScooter);
    void scheduleHeartFullNotification(deps.getNotificationsEnabled(), profile.nextHeartAt);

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
    deps.onRenderSocial(deps.getActiveScreen());
  };

  const switchScreen = (target: ScreenId): void => {
    const prevScreen = deps.getActiveScreen();
    deps.setActiveScreen(target);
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
      deps.ensureHomeBike3D();
      requestAnimationFrame(() => deps.refreshHomeBike3DSize());
    } else {
      sfx.setMusicTrack('home');
      deps.onRenderSocial(target);
    }
    deps.syncRenderLoops();
  };

  const cycleHomeScooter = (delta: number): void => {
    const unlockedIndices = getUnlockedHomeBikeIndices();
    if (unlockedIndices.length <= 1) return;
    sfx.unlockFromGesture();
    sfx.playUiClick();
    const pos = Math.max(0, unlockedIndices.indexOf(deps.getHomeCarouselIndex()));
    const nextIdx = unlockedIndices[(pos + delta + unlockedIndices.length) % unlockedIndices.length];
    deps.setHomeCarouselIndex(nextIdx);
    profile.equippedScooter = SCOOTER_COLLECTION[nextIdx].id;
    saveProfile(profile);
    renderHomeScreen();
  };

  return {
    isScooterUnlocked,
    updateHeartDisplays,
    renderHomeScreen,
    syncQuickMuteButton,
    persistAndSyncProfile,
    switchScreen,
    cycleHomeScooter,
  };
}
