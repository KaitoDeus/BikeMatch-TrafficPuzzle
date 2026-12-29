import type { SoundEffects } from '../../audio/sfx.ts';
import {
  getEffectiveNotificationState,
  requestNotificationPermission,
  scheduleHeartFullNotification,
} from '../../io/notifications.ts';
import { syncProfileToCloud } from '../../services/backend-client.ts';
import type { PlayerProfile } from '../../state/player-profile.ts';
import { getLocale, t, toggleLocale } from '../i18n.ts';
import { renderIcon } from '../icons.ts';

export interface SettingsControllerDeps {
  sfx: SoundEffects;
  profile: PlayerProfile;
  getActiveScreen: () => string;
  getNotificationsEnabled: () => boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
  isOverlayHidden: () => boolean;
  showToast: (msg: string) => void;
  onRestart: () => void;
  onQuitToHome: () => void;
  onSaveProgress?: () => void;
  onReplayTutorial?: () => void;
  onLanguageChanged?: () => void;
}

export interface SettingsController {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
  updateButtons: () => void;
}

export function createSettingsController(deps: SettingsControllerDeps): SettingsController {
  const settingsModal = document.getElementById('settings-modal') as HTMLDivElement;
  const btnCloseSettings = document.getElementById('btn-close-settings') as HTMLButtonElement;
  const btnToggleSfx = document.getElementById('btn-toggle-sfx') as HTMLButtonElement;
  const btnToggleMusic = document.getElementById('btn-toggle-music') as HTMLButtonElement;
  const btnToggleHaptic = document.getElementById('btn-toggle-haptic') as HTMLButtonElement;
  const btnToggleNotifications = document.getElementById('btn-toggle-notifications') as HTMLButtonElement;
  const btnSettingsRestart = document.getElementById('btn-settings-restart') as HTMLButtonElement;
  const btnSettingsHome = document.getElementById('btn-settings-home') as HTMLButtonElement;
  const btnSettingsTerms = document.getElementById('btn-settings-terms') as HTMLButtonElement;
  const btnSettingsPrivacy = document.getElementById('btn-settings-privacy') as HTMLButtonElement;
  const btnSettingsProgress = document.getElementById('btn-settings-progress') as HTMLButtonElement;
  const btnReplayTutorial = document.getElementById('btn-replay-tutorial') as HTMLButtonElement | null;
  const btnLangToggle = document.getElementById('btn-lang-toggle') as HTMLButtonElement | null;
  const btnGpLangToggle = document.getElementById('btn-gp-lang-toggle') as HTMLButtonElement | null;
  const sliderSfxVolume = document.getElementById('slider-sfx-volume') as HTMLInputElement;
  const labelSfxVolume = document.getElementById('label-sfx-volume') as HTMLSpanElement;
  const sliderMusicVolume = document.getElementById('slider-music-volume') as HTMLInputElement;
  const labelMusicVolume = document.getElementById('label-music-volume') as HTMLSpanElement;

  const gameplaySettingsModal = document.getElementById('gameplay-settings-modal') as HTMLDivElement;
  const btnCloseGameplaySettings = document.getElementById('btn-close-gameplay-settings') as HTMLButtonElement;
  const btnGpToggleSfx = document.getElementById('btn-gp-toggle-sfx') as HTMLButtonElement;
  const btnGpToggleMusic = document.getElementById('btn-gp-toggle-music') as HTMLButtonElement;
  const btnGpToggleHaptic = document.getElementById('btn-gp-toggle-haptic') as HTMLButtonElement;
  const sliderGpSfxVolume = document.getElementById('slider-gp-sfx-volume') as HTMLInputElement;
  const labelGpSfxVolume = document.getElementById('label-gp-sfx-volume') as HTMLSpanElement;
  const sliderGpMusicVolume = document.getElementById('slider-gp-music-volume') as HTMLInputElement;
  const labelGpMusicVolume = document.getElementById('label-gp-music-volume') as HTMLSpanElement;
  const btnGpResume = document.getElementById('btn-gp-resume') as HTMLButtonElement;

  const updateButtons = (): void => {
    const sfxOn = !deps.sfx.isMuted();
    const sfxCls = `btn ${sfxOn ? 'btn-success' : 'btn-secondary'} setting-square-btn`;
    const sfxIcon = renderIcon(sfxOn ? 'soundOn' : 'soundOff', 28);
    btnToggleSfx.className = sfxCls;
    btnToggleSfx.innerHTML = sfxIcon;
    btnGpToggleSfx.className = sfxCls;
    btnGpToggleSfx.innerHTML = sfxIcon;

    const musicOn = deps.sfx.isMusicEnabled();
    const musicCls = `btn ${musicOn ? 'btn-success' : 'btn-secondary'} setting-square-btn`;
    const musicIcon = renderIcon(musicOn ? 'musicOn' : 'musicOff', 28);
    btnToggleMusic.className = musicCls;
    btnToggleMusic.innerHTML = musicIcon;
    btnGpToggleMusic.className = musicCls;
    btnGpToggleMusic.innerHTML = musicIcon;

    const hapOn = deps.sfx.isHapticEnabled();
    const hapCls = `btn ${hapOn ? 'btn-success' : 'btn-secondary'} setting-square-btn`;
    const hapIcon = renderIcon(hapOn ? 'hapticOn' : 'hapticOff', 28);
    btnToggleHaptic.className = hapCls;
    btnToggleHaptic.innerHTML = hapIcon;
    btnGpToggleHaptic.className = hapCls;
    btnGpToggleHaptic.innerHTML = hapIcon;

    const notifOn = getEffectiveNotificationState(deps.getNotificationsEnabled());
    btnToggleNotifications.className = `notif-switch${notifOn ? ' is-on' : ' is-off'}`;
    btnToggleNotifications.setAttribute('aria-pressed', String(notifOn));
    btnToggleNotifications.innerHTML = `<span class="notif-switch-text">${notifOn ? 'On' : 'Off'}</span><span class="notif-switch-knob"></span>`;

    const sfxPct = Math.round(deps.sfx.getSfxVolume() * 100);
    sliderSfxVolume.value = String(sfxPct);
    labelSfxVolume.textContent = `${sfxPct}%`;
    sliderGpSfxVolume.value = String(sfxPct);
    labelGpSfxVolume.textContent = `${sfxPct}%`;

    const musPct = Math.round(deps.sfx.getMusicVolume() * 100);
    sliderMusicVolume.value = String(musPct);
    labelMusicVolume.textContent = `${musPct}%`;
    sliderGpMusicVolume.value = String(musPct);
    labelGpMusicVolume.textContent = `${musPct}%`;

    const isGoogle = deps.profile.authProvider === 'google';
    const progressText = isGoogle ? 'Google Cloud · Sync Now' : t('settings.syncCloud');
    btnSettingsProgress.innerHTML = `${renderIcon('check', 18)}<span>${progressText}</span>`;

    const langLabel = `${t('settings.language')}: ${getLocale().toUpperCase()}`;
    [btnLangToggle, btnGpLangToggle].forEach((b) => {
      if (b) b.innerHTML = `${renderIcon('globe', 16)}<span>${langLabel}</span>`;
    });
  };

  const open = (): void => {
    deps.sfx.unlockFromGesture();
    deps.sfx.playUiClick();
    deps.setNotificationsEnabled(getEffectiveNotificationState(deps.getNotificationsEnabled()));
    updateButtons();
    if (deps.getActiveScreen() === 'gameplay') {
      deps.setScreensInert(true, false);
      gameplaySettingsModal.classList.remove('hidden');
    } else {
      deps.setScreensInert(true, true);
      settingsModal.classList.remove('hidden');
    }
  };

  const close = (): void => {
    deps.sfx.playUiClick();
    settingsModal.classList.add('hidden');
    gameplaySettingsModal.classList.add('hidden');
    if (deps.isOverlayHidden()) {
      deps.setScreensInert(false);
    }
  };

  const isOpen = (): boolean =>
    !settingsModal.classList.contains('hidden') ||
    !gameplaySettingsModal.classList.contains('hidden');

  document.querySelectorAll<HTMLElement>('[data-open-settings]').forEach((btn) => {
    btn.addEventListener('click', open);
  });
  btnCloseSettings.addEventListener('click', close);
  btnCloseGameplaySettings.addEventListener('click', close);
  btnGpResume.addEventListener('click', close);
  gameplaySettingsModal.addEventListener('click', (e) => {
    if (e.target === gameplaySettingsModal) close();
  });

  btnSettingsRestart.addEventListener('click', () => {
    close();
    deps.onRestart();
  });
  btnSettingsHome.addEventListener('click', () => {
    close();
    deps.onQuitToHome();
  });

  [btnToggleSfx, btnGpToggleSfx].forEach((btn) => {
    btn.addEventListener('click', () => {
      deps.sfx.toggleMute();
      updateButtons();
    });
  });
  [btnToggleMusic, btnGpToggleMusic].forEach((btn) => {
    btn.addEventListener('click', () => {
      deps.sfx.toggleMusic();
      updateButtons();
    });
  });
  [btnToggleHaptic, btnGpToggleHaptic].forEach((btn) => {
    btn.addEventListener('click', () => {
      deps.sfx.toggleHaptic();
      updateButtons();
    });
  });

  btnToggleNotifications.addEventListener('click', () => {
    deps.sfx.playUiClick();
    const currentlyEffectiveOn = getEffectiveNotificationState(deps.getNotificationsEnabled());
    if (currentlyEffectiveOn) {
      deps.setNotificationsEnabled(false);
      localStorage.setItem('bike_match_notifications', '0');
      updateButtons();
      void scheduleHeartFullNotification(false, null);
      deps.showToast('Notifications turned off.');
      return;
    }

    void requestNotificationPermission().then((granted) => {
      if (granted) {
        deps.setNotificationsEnabled(true);
        localStorage.setItem('bike_match_notifications', '1');
        updateButtons();
        void scheduleHeartFullNotification(true, deps.profile.nextHeartAt);
        deps.showToast('Notifications enabled for Heart refills!');
      } else {
        deps.setNotificationsEnabled(false);
        localStorage.setItem('bike_match_notifications', '0');
        updateButtons();
        deps.showToast('Browser blocked Notifications — enable them in site settings.');
      }
    });
  });

  btnSettingsTerms.addEventListener('click', () => {
    deps.sfx.playUiClick();
    deps.showToast('Terms: © 2026 Khải (KaitoDeus) · Bike Match Demo.');
  });
  btnSettingsPrivacy.addEventListener('click', () => {
    deps.sfx.playUiClick();
    deps.showToast('Privacy: Bike Match Demo by Khải (KaitoDeus). Saved locally.');
  });
  btnSettingsProgress.addEventListener('click', () => {
    deps.sfx.playUiClick();
    btnSettingsProgress.disabled = true;
    btnSettingsProgress.innerHTML = `${renderIcon('check', 18)}<span>Syncing…</span>`;
    void syncProfileToCloud(deps.profile)
      .then((res) => {
        deps.onSaveProgress?.();
        deps.showToast(res.message);
      })
      .finally(() => {
        btnSettingsProgress.disabled = false;
        updateButtons();
      });
  });
  btnReplayTutorial?.addEventListener('click', () => {
    deps.sfx.playUiClick();
    close();
    deps.onReplayTutorial?.();
  });

  [btnLangToggle, btnGpLangToggle].forEach((btn) => {
    btn?.addEventListener('click', () => {
      deps.sfx.playUiClick();
      toggleLocale();
      updateButtons();
      deps.onLanguageChanged?.();
    });
  });

  [sliderSfxVolume, sliderGpSfxVolume].forEach((slider) => {
    slider.addEventListener('input', () => {
      const pct = Number(slider.value);
      deps.sfx.setSfxVolume(pct / 100);
      updateButtons();
    });
  });
  [sliderMusicVolume, sliderGpMusicVolume].forEach((slider) => {
    slider.addEventListener('input', () => {
      const pct = Number(slider.value);
      deps.sfx.setMusicVolume(pct / 100);
      updateButtons();
    });
  });

  return { open, close, isOpen, updateButtons };
}
