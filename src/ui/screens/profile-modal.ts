import type { SoundEffects } from '../../audio/sfx.ts';
import {
  getStreakMultiplier,
  SCOOTER_COLLECTION,
  TEAMS_CATALOG,
  type PlayerProfile,
} from '../../state/player-profile.ts';

export interface ProfileModalDeps {
  profile: PlayerProfile;
  levelFiles: string[];
  sfx: SoundEffects;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
}

export function initProfileModal(deps: ProfileModalDeps): { open: () => void } {
  const modal = document.getElementById('profile-modal') as HTMLDivElement | null;
  const closeBtn = document.getElementById('btn-close-profile-modal') as HTMLButtonElement | null;
  const okBtn = document.getElementById('btn-profile-modal-ok') as HTMLButtonElement | null;

  const close = (): void => {
    if (!modal) return;
    modal.classList.add('hidden');
    deps.setScreensInert(false);
  };

  closeBtn?.addEventListener('click', () => {
    deps.sfx.playUiClick();
    close();
  });
  okBtn?.addEventListener('click', () => {
    deps.sfx.playUiClick();
    close();
  });
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) {
      deps.sfx.playUiClick();
      close();
    }
  });

  const open = (): void => {
    if (!modal) return;
    const { profile, levelFiles } = deps;
    const nameEl = document.getElementById('profile-modal-name');
    const bikeEl = document.getElementById('profile-modal-bike');
    const levelEl = document.getElementById('profile-stat-level');
    const teamEl = document.getElementById('profile-stat-team');
    const firstTryEl = document.getElementById('profile-stat-first-try');
    const winsEl = document.getElementById('profile-stat-wins');
    const streakEl = document.getElementById('profile-stat-streak');
    const scoreEl = document.getElementById('profile-stat-score');

    const team = TEAMS_CATALOG.find((t) => t.id === profile.teamId);
    const bike = SCOOTER_COLLECTION.find((c) => c.id === profile.equippedScooter);
    const currentLv = Math.min(levelFiles.length, profile.clearedFiles.length + 1);

    if (nameEl) nameEl.textContent = profile.playerName || 'Player One';
    if (bikeEl) bikeEl.textContent = bike ? bike.name : 'Metro Cub 99';
    if (levelEl) levelEl.textContent = `Level ${currentLv} (${profile.clearedFiles.length}/${levelFiles.length})`;
    if (teamEl) teamEl.textContent = team ? team.name : 'No Team';
    if (firstTryEl) firstTryEl.textContent = String(profile.firstTryWins ?? 0);
    if (winsEl) winsEl.textContent = String(profile.totalWins ?? profile.clearedFiles.length);
    if (streakEl) {
      streakEl.textContent = `${profile.bestStreak} (x${getStreakMultiplier(profile.bestStreak)})`;
    }
    if (scoreEl) scoreEl.textContent = profile.score.toLocaleString('en-US');

    deps.setScreensInert(true, false);
    modal.classList.remove('hidden');
  };

  return { open };
}
