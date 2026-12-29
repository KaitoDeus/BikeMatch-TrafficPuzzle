import type { SoundEffects } from '../../audio/sfx.ts';
import type { LevelData } from '../../core/types.ts';
import type { PlayerProfile } from '../../state/player-profile.ts';
import { renderIcon } from '../icons.ts';

export const VIETNAM_JOURNEY_STOPS = [
  { city: 'Hanoi', subtitle: 'Old Quarter Lanes · First Ride', bgTheme: 'hanoi', bgLabel: 'Hanoi City' },
  { city: 'Da Nang', subtitle: 'Dragon Bridge Bay · 5-Color Dock', bgTheme: 'danang', bgLabel: 'Dragon Bridge' },
  { city: 'Hue', subtitle: 'Imperial Citadel · Countryside River', bgTheme: 'hue', bgLabel: 'Hue Countryside' },
  { city: 'Nha Trang', subtitle: 'Coastal Boulevard · Sea & Palms', bgTheme: 'nhatrang', bgLabel: 'Nha Trang Sea' },
  { city: 'Ho Chi Minh City', subtitle: 'Ben Nha Rong · Saigon River', bgTheme: 'hcmc', bgLabel: 'Ben Nha Rong' },
  { city: 'Phu Quoc', subtitle: 'Pearl Island · Dual Tunnels', bgTheme: 'phuquoc', bgLabel: 'Phu Quoc Island' },
  { city: 'Hoi An', subtitle: 'Lantern Town · Multi-Key Gates', bgTheme: 'hoian', bgLabel: 'Hoi An Lanterns' },
  { city: 'Sa Pa', subtitle: 'Misty Pass · Traffic Signals', bgTheme: 'sapa', bgLabel: 'Sa Pa Terraces' },
  { city: 'Ha Long', subtitle: 'Emerald Bay · Mystery Tarps', bgTheme: 'halong', bgLabel: 'Ha Long Bay' },
  { city: 'Can Tho', subtitle: 'Floating Market · Cargo Haulers', bgTheme: 'cantho', bgLabel: 'Can Tho River' },
  { city: 'Da Lat', subtitle: 'Pine Hills · Signal Crossing', bgTheme: 'dalat', bgLabel: 'Da Lat Pines' },
  { city: 'Ninh Binh', subtitle: 'Trang An River · Twin Locks', bgTheme: 'ninhbinh', bgLabel: 'Trang An River' },
  { city: 'Quy Nhon', subtitle: 'Ky Co Bay · Mystery Line', bgTheme: 'quynhon', bgLabel: 'Ky Co Bay' },
  { city: 'Cat Ba', subtitle: 'Lan Ha Lagoon · Cargo Dock', bgTheme: 'catba', bgLabel: 'Lan Ha Lagoon' },
  { city: 'Con Dao', subtitle: 'Island Road · Ruby Vault', bgTheme: 'condao', bgLabel: 'Con Dao Island' },
  { city: 'Phong Nha', subtitle: 'Karst Gorge · Grand Mix', bgTheme: 'phongnha', bgLabel: 'Phong Nha Gorge' },
];

export interface JourneyRenderDeps {
  journeyList: HTMLDivElement;
  levelFiles: string[];
  levelMetas: LevelData[];
  profile: PlayerProfile;
  homeSelectedLevelIndex: number;
  sfx: SoundEffects;
  persistAndSyncProfile: () => void;
  showToast: (msg: string) => void;
  onSelectLevel: (idx: number) => void;
}

export function renderJourneyView(deps: JourneyRenderDeps): void {
  const {
    journeyList,
    levelFiles,
    levelMetas,
    profile,
    homeSelectedLevelIndex,
    sfx,
    persistAndSyncProfile,
    showToast,
    onSelectLevel,
  } = deps;

  journeyList.innerHTML = '';
  levelFiles.forEach((file, idx) => {
    const meta = levelMetas[idx];
    const fallbackStop = VIETNAM_JOURNEY_STOPS[idx] ?? {
      city: `City ${idx + 1}`,
      subtitle: `Stage ${idx + 1}`,
      bgTheme: 'hanoi',
      bgLabel: `City ${idx + 1}`,
    };
    const stop = {
      city: meta?.city ?? fallbackStop.city,
      subtitle: meta?.subtitle ?? fallbackStop.subtitle,
      bgTheme: meta?.bgTheme ?? fallbackStop.bgTheme,
      bgLabel: meta?.bgLabel ?? fallbackStop.bgLabel,
    };
    const cleared = profile.clearedFiles.includes(file);
    const unlocked = idx === 0 || cleared || profile.clearedFiles.includes(levelFiles[idx - 1]);
    const isCurrent = idx === homeSelectedLevelIndex;
    const isUsingBg = (profile.homeBackdrop || 'hanoi') === stop.bgTheme;
    const stars = cleared ? (profile.levelStars?.[file] ?? 1) : 0;
    const starsHtml = cleared
      ? `<div class="journey-stars-row" aria-label="${stars} of 3 stars">${[1, 2, 3]
          .map((n) => renderIcon(n <= stars ? 'star' : 'starEmpty', 11))
          .join('')}</div>`
      : '';

    const card = document.createElement('div');
    card.className = `journey-stop-card${cleared ? ' is-cleared' : !unlocked ? ' is-locked' : isCurrent ? ' is-current' : ''}`;
    card.innerHTML = `
      <div class="journey-stop-left">
        <span class="journey-num-badge">${cleared ? renderIcon('check', 16) : unlocked ? idx + 1 : renderIcon('lock', 15)}</span>
        <div>
          <div class="journey-city-name">Level ${idx + 1} · ${stop.city}</div>
          <div class="journey-city-sub">${unlocked ? stop.subtitle : `Clear Level ${idx} to unlock`}</div>
          ${starsHtml}
        </div>
      </div>
      <div class="journey-stop-actions">
        ${
          cleared
            ? `<button class="btn btn-sm ${isUsingBg ? 'btn-secondary' : 'btn-primary'}" data-use-bg="${stop.bgTheme}" type="button" ${isUsingBg ? 'disabled' : ''}>
                ${isUsingBg ? `${renderIcon('check', 13)}<span>Using</span>` : '<span>Use</span>'}
              </button>`
            : ''
        }
        ${
          unlocked
            ? `<button class="btn btn-sm ${cleared ? 'btn-success' : 'btn-primary'}" data-play-stop type="button">
                ${renderIcon('play', 14)}
                <span>${cleared ? 'Replay' : 'Play'}</span>
              </button>`
            : `<button class="btn btn-sm btn-secondary" type="button" disabled>
                ${renderIcon('lock', 14)}
                <span>Locked</span>
              </button>`
        }
      </div>
    `;

    const useBtn = card.querySelector<HTMLButtonElement>('[data-use-bg]');
    if (useBtn) {
      useBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sfx.unlockFromGesture();
        sfx.playUiClick();
        profile.homeBackdrop = stop.bgTheme;
        persistAndSyncProfile();
        renderJourneyView(deps);
        showToast(`Home background changed to ${stop.bgLabel}!`);
      });
    }

    card.addEventListener('click', () => {
      sfx.unlockFromGesture();
      if (!unlocked) {
        sfx.playBlocked();
        showToast(`Clear Level ${idx} first to unlock Level ${idx + 1}!`);
        return;
      }
      sfx.playUiClick();
      onSelectLevel(idx);
    });
    journeyList.appendChild(card);
  });
}
