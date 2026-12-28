import type { SoundEffects } from '../../audio/sfx.ts';
import { linkAccountProvider, syncProfileToCloud } from '../../services/backend-client.ts';
import {
  getStreakMultiplier,
  SCOOTER_COLLECTION,
  TEAMS_CATALOG,
  type PlayerProfile,
} from '../../state/player-profile.ts';
import { escapeHtml, sanitizeAvatarUrl } from '../escape-html.ts';

export interface ProfileModalDeps {
  profile: PlayerProfile;
  levelFiles: string[];
  sfx: SoundEffects;
  persistAndSyncProfile: () => void;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
  showToast?: (msg: string) => void;
}

export function renderAvatarMarkup(avatarUrl: string | null, svgSize = 42): string {
  const safeUrl = sanitizeAvatarUrl(avatarUrl);
  if (safeUrl) {
    return `<img src="${safeUrl}" alt="Player avatar" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;" />`;
  }
  return `
    <svg viewBox="0 0 40 40" width="${svgSize}" height="${svgSize}" aria-hidden="true">
      <circle cx="20" cy="14" r="6.8" fill="#ffffff" />
      <path d="M8.5 34c0-6.4 5.2-10.6 11.5-10.6S31.5 27.6 31.5 34z" fill="#ffffff" />
    </svg>
  `;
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
    const modalAvatarBox = modal?.querySelector('.profile-avatar-sq');
    if (modalAvatarBox) {
      modalAvatarBox.innerHTML = renderAvatarMarkup(profile.avatarUrl, 64);
    }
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
        profile.authProvider === 'google' ? 'Google Linked' : 'Guest Account';
      const syncTime = profile.lastSyncedAt
        ? new Date(profile.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : 'Local Only';
      cloudBar.innerHTML = `
        <div class="profile-cloud-meta">
          <strong>${escapeHtml(providerLabel)}</strong>
          <span>ID: ${escapeHtml(profile.userId.slice(0, 8))} · Synced: ${escapeHtml(syncTime)}</span>
        </div>
        <div class="profile-cloud-actions">
          ${
            profile.authProvider === 'guest'
              ? `<button id="btn-link-google" class="btn btn-primary btn-sm" type="button">Link Google</button>`
              : `<span class="tier-chip is-reached">${escapeHtml(profile.linkedEmail ?? providerLabel)}</span>`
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

  const openPencilChoiceDialog = (): void => {
    document.getElementById('profile-pencil-dialog')?.remove();
    const backdrop = document.createElement('div');
    backdrop.id = 'profile-pencil-dialog';
    backdrop.className = 'overlay';
    backdrop.style.zIndex = '1100';
    backdrop.innerHTML = `
      <div class="overlay-card" style="max-width:340px;">
        <h2 style="margin-bottom:6px;">Customize Profile</h2>
        <p style="margin-bottom:14px;">Choose what you would like to update:</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button id="btn-choice-change-avatar" class="btn btn-primary" type="button">Change Avatar</button>
          <button id="btn-choice-edit-name" class="btn btn-success" type="button">Edit Name</button>
          <button id="btn-choice-cancel" class="btn btn-secondary" type="button">Cancel</button>
        </div>
        <input id="profile-avatar-file-input" type="file" accept="image/*" style="display:none;" />
      </div>
    `;

    const closeDialog = (): void => {
      backdrop.remove();
    };

    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) {
        deps.sfx.playUiClick();
        closeDialog();
      }
    });

    backdrop.querySelector('#btn-choice-cancel')?.addEventListener('click', () => {
      deps.sfx.playUiClick();
      closeDialog();
    });

    backdrop.querySelector('#btn-choice-edit-name')?.addEventListener('click', () => {
      deps.sfx.playUiClick();
      closeDialog();
      const next = window.prompt('Enter your rider name:', deps.profile.playerName || 'Player One');
      if (next !== null && next.trim()) {
        deps.profile.playerName = next.trim().slice(0, 18);
        deps.persistAndSyncProfile();
        syncFields();
        deps.showToast?.('Player name updated!');
      }
    });

    const fileInput = backdrop.querySelector('#profile-avatar-file-input') as HTMLInputElement | null;
    backdrop.querySelector('#btn-choice-change-avatar')?.addEventListener('click', () => {
      deps.sfx.playUiClick();
      fileInput?.click();
    });

    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const size = 160;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            deps.profile.avatarUrl = canvas.toDataURL('image/jpeg', 0.85);
            deps.persistAndSyncProfile();
            syncFields();
            deps.showToast?.('Avatar updated!');
          }
          closeDialog();
        };
        img.src = String(reader.result ?? '');
      };
      reader.readAsDataURL(file);
    });

    document.body.appendChild(backdrop);
  };

  editNameBtn?.addEventListener('click', () => {
    deps.sfx.playUiClick();
    openPencilChoiceDialog();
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
