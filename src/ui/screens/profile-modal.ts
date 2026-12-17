import type { SoundEffects } from '../../audio/sfx.ts';
import { linkAccountProvider, syncProfileToCloud } from '../../services/backend-client.ts';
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
  persistAndSyncProfile: () => void;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
  showToast?: (msg: string) => void;
}

export function initProfileModal(deps: ProfileModalDeps): { open: () => void } {
  const modal = document.getElementById('profile-modal') as HTMLDivElement | null;
  const closeBtn = document.getElementById('btn-close-profile-modal') as HTMLButtonElement | null;
  const editNameBtn = document.getElementById('btn-profile-edit-name') as HTMLButtonElement | null;

  const syncFields = (): void => {
    const { profile, levelFiles } = deps;
    const nameEl = document.getElementById('profile-modal-name');
    const bikeEl = document.getElementById('profile-modal-bike');
    const levelNumEl = document.getElementById('profile-stat-level-num');
    const teamEl = document.getElementById('profile-stat-team');
    const firstTryEl = document.getElementById('profile-stat-first-try');
    const winsEl = document.getElementById('profile-stat-wins');
    const streakEl = document.getElementById('profile-stat-streak');
    const clearedEl = document.getElementById('profile-stat-cleared');
    const bikesEl = document.getElementById('profile-stat-bikes');
    const scoreEl = document.getElementById('profile-stat-score');

    const team = TEAMS_CATALOG.find((t) => t.id === profile.teamId);
    const bike = SCOOTER_COLLECTION.find((c) => c.id === profile.equippedScooter);
    const currentLv = Math.min(levelFiles.length, profile.clearedFiles.length + 1);
    const unlockedBikes = SCOOTER_COLLECTION.filter(
      (c) => profile.clearedFiles.length >= c.unlockLevelIndex
    ).length;

    if (nameEl) nameEl.textContent = profile.playerName || 'Player One';
    if (bikeEl) bikeEl.textContent = bike ? bike.name : 'Metro Cub 99';
    if (levelNumEl) levelNumEl.textContent = String(currentLv);
    if (teamEl) teamEl.textContent = team ? team.name.toUpperCase() : 'NO TEAM';
    if (firstTryEl) firstTryEl.textContent = String(profile.firstTryWins ?? 0);
    if (winsEl) winsEl.textContent = String(profile.totalWins ?? profile.clearedFiles.length);
    if (streakEl) {
      streakEl.textContent = `${profile.bestStreak} (x${getStreakMultiplier(profile.bestStreak)})`;
    }
    if (clearedEl) clearedEl.textContent = `${profile.clearedFiles.length}/${levelFiles.length}`;
    if (bikesEl) bikesEl.textContent = `${unlockedBikes}/${SCOOTER_COLLECTION.length}`;
    if (scoreEl) scoreEl.textContent = profile.score.toLocaleString('en-US');

    const cloudBar = document.getElementById('profile-cloud-bar');
    if (cloudBar) {
      const providerLabel =
        profile.authProvider === 'google'
          ? 'Google Linked'
          : profile.authProvider === 'facebook'
            ? 'Facebook Linked'
            : 'Guest Account';
      const syncTime = profile.lastSyncedAt
        ? new Date(profile.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : 'Local Only';
      cloudBar.innerHTML = `
        <div class="profile-cloud-meta">
          <strong>${providerLabel}</strong>
          <span>ID: ${profile.userId.slice(0, 8)} · Synced: ${syncTime}</span>
        </div>
        <div class="profile-cloud-actions">
          ${
            profile.authProvider === 'guest'
              ? `<button id="btn-link-google" class="btn btn-primary btn-sm" type="button">Link Google</button>
                 <button id="btn-link-facebook" class="btn btn-secondary btn-sm" type="button">Link Facebook</button>`
              : `<span class="tier-chip is-reached">${profile.linkedEmail ?? providerLabel}</span>`
          }
          <button id="btn-cloud-sync-now" class="btn btn-success btn-sm" type="button">Sync Cloud</button>
        </div>
      `;

      cloudBar.querySelector('#btn-link-google')?.addEventListener('click', async () => {
        deps.sfx.playUiClick();
        const res = await linkAccountProvider(profile, 'google');
        deps.persistAndSyncProfile();
        syncFields();
        deps.showToast?.(res.message);
      });
      cloudBar.querySelector('#btn-link-facebook')?.addEventListener('click', async () => {
        deps.sfx.playUiClick();
        const res = await linkAccountProvider(profile, 'facebook');
        deps.persistAndSyncProfile();
        syncFields();
        deps.showToast?.(res.message);
      });
      const syncBtn = cloudBar.querySelector('#btn-cloud-sync-now') as HTMLButtonElement | null;
      syncBtn?.addEventListener('click', async () => {
        deps.sfx.playUiClick();
        syncBtn.disabled = true;
        syncBtn.textContent = 'Syncing…';
        try {
          const res = await syncProfileToCloud(profile);
          deps.persistAndSyncProfile();
          syncFields();
          deps.showToast?.(res.message);
        } finally {
          syncBtn.disabled = false;
        }
      });
    }
  };

  const close = (): void => {
    if (!modal) return;
    modal.classList.add('hidden');
    deps.setScreensInert(false);
  };

  closeBtn?.addEventListener('click', () => {
    deps.sfx.playUiClick();
    close();
  });

  editNameBtn?.addEventListener('click', () => {
    deps.sfx.playUiClick();
    const next = window.prompt('Enter your rider name:', deps.profile.playerName || 'Player One');
    if (next !== null && next.trim()) {
      deps.profile.playerName = next.trim().slice(0, 18);
      deps.persistAndSyncProfile();
      syncFields();
    }
  });

  modal?.addEventListener('click', (e) => {
    if (e.target === modal) {
      deps.sfx.playUiClick();
      close();
    }
  });

  const open = (): void => {
    if (!modal) return;
    syncFields();
    deps.setScreensInert(true, true);
    modal.classList.remove('hidden');
  };

  return { open };
}
