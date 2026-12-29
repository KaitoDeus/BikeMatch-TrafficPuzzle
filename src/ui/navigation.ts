import type { SoundEffects } from '../audio/sfx.ts';
import { t } from './i18n.ts';
import { renderIcon, type UiIconName } from './icons.ts';

export type ScreenId =
  | 'splash'
  | 'home'
  | 'gameplay'
  | 'shop'
  | 'leaderboard'
  | 'teams'
  | 'collection'
  | 'streak'
  | 'journey';

export const TAB_SCREEN_ORDER: ScreenId[] = ['shop', 'leaderboard', 'home', 'teams', 'collection'];

const BOTTOM_NAV_ITEMS: Array<{ id: ScreenId; icon: UiIconName; labelKey: string }> = [
  { id: 'shop', icon: 'shop', labelKey: 'nav.shop' },
  { id: 'leaderboard', icon: 'trophy', labelKey: 'nav.ranks' },
  { id: 'home', icon: 'home', labelKey: 'nav.home' },
  { id: 'teams', icon: 'team', labelKey: 'nav.teams' },
  { id: 'collection', icon: 'collection', labelKey: 'nav.garage' },
];

export function mountBottomNavBars(
  sfx: SoundEffects,
  switchScreen: (target: ScreenId) => void
): void {
  document.querySelectorAll<HTMLElement>('.main-bottom-nav').forEach((nav) => {
    const activeId = nav.dataset.activeNav ?? 'home';
    nav.innerHTML = '';
    for (const item of BOTTOM_NAV_ITEMS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bottom-tab-btn${item.id === activeId ? ' is-active' : ''}`;
      btn.innerHTML = `<span class="tab-icon">${renderIcon(item.icon, item.id === activeId ? 28 : 25)}</span><span class="tab-label">${t(item.labelKey)}</span>`;
      btn.addEventListener('click', () => {
        sfx.unlockFromGesture();
        sfx.playUiClick();
        switchScreen(item.id);
      });
      nav.appendChild(btn);
    }
  });
}

export function attachTabSwipeGesture(deps: {
  sfx: SoundEffects;
  getActiveScreen: () => ScreenId;
  isModalOpen: () => boolean;
  onSuppressTap: () => void;
  switchScreen: (target: ScreenId) => void;
}): void {
  const viewportEl = document.querySelector<HTMLElement>('.game-viewport');
  if (!viewportEl) return;

  let swipeActive = false;
  let swipeStartX = 0;
  let swipeStartY = 0;

  viewportEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!TAB_SCREEN_ORDER.includes(deps.getActiveScreen())) return;
    if (deps.isModalOpen()) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, select, input, a, #home-3d-canvas')) return;
    swipeActive = true;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
  });

  const finishSwipe = (e: PointerEvent) => {
    if (!swipeActive) return;
    swipeActive = false;
    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;
    if (Math.abs(dx) > 14) {
      deps.onSuppressTap();
    }
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    const currentIdx = TAB_SCREEN_ORDER.indexOf(deps.getActiveScreen());
    if (currentIdx === -1) return;
    const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx >= 0 && nextIdx < TAB_SCREEN_ORDER.length) {
      deps.sfx.unlockFromGesture();
      deps.sfx.playUiClick();
      deps.switchScreen(TAB_SCREEN_ORDER[nextIdx]);
    }
  };

  viewportEl.addEventListener('pointerup', finishSwipe);
  viewportEl.addEventListener('pointercancel', () => {
    swipeActive = false;
  });
}
