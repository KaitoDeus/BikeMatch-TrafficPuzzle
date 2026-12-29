import type { SoundEffects } from '../audio/sfx.ts';
import type { SpriteSheetManager } from '../render/spritesheet.ts';
import type { PlayerProfile } from '../state/player-profile.ts';
import { t } from './i18n.ts';
import { renderIcon } from './icons.ts';
import { DEMO_H, DEMO_W, TutorialDemoPlayer, type TutorialTab } from './tutorial-demos.ts';

export interface TutorialDeps {
  profile: PlayerProfile;
  sfx: SoundEffects;
  sprites: SpriteSheetManager;
  persistProfile: () => void;
}

export interface TutorialController {
  onLevelStarted: (levelId: number) => void;
  isOpen: () => boolean;
  close: () => void;
  resetForReplay: () => void;
}

const TAB_LEGENDS: Record<TutorialTab, string> = {
  basics: 'Tap → Match 3',
  rules: '',
  boosters: '',
  obstacles: '',
};

export function initTutorialController(deps: TutorialDeps): TutorialController {
  const layer = document.getElementById('tutorial-layer') as HTMLDivElement;
  const demo = new TutorialDemoPlayer();
  let activeTab: TutorialTab = 'basics';
  let rafId: number | null = null;
  let lastFrame = 0;

  function stopLoop(): void {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function close(): void {
    stopLoop();
    deps.profile.tutorialCompleted = true;
    deps.persistProfile();
    layer.innerHTML = '';
    layer.classList.add('hidden');
  }

  function startCanvasLoop(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = DEMO_W * dpr;
    canvas.height = DEMO_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    demo.reset();
    lastFrame = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(48, now - lastFrame);
      lastFrame = now;
      demo.renderFrame(ctx, deps.sprites, activeTab, now, dt);
      rafId = window.requestAnimationFrame(tick);
    };

    stopLoop();
    rafId = window.requestAnimationFrame(tick);
  }

  function renderPopup(): void {
    const cardsHtml =
      activeTab === 'boosters'
        ? `
          <div class="tutorial-info-grid">
            <div class="tutorial-info-card">
              <div class="tutorial-info-icon">${renderIcon('undo', 18)}</div>
              <div class="tutorial-info-copy"><strong>Undo (Z)</strong><span>Step back 1 move</span></div>
            </div>
            <div class="tutorial-info-card">
              <div class="tutorial-info-icon">${renderIcon('shuffle', 18)}</div>
              <div class="tutorial-info-copy"><strong>Shuffle (S)</strong><span>Scramble bike colors</span></div>
            </div>
            <div class="tutorial-info-card">
              <div class="tutorial-info-icon">${renderIcon('collection', 18)}</div>
              <div class="tutorial-info-copy"><strong>Park 3 (P)</strong><span>Store 3 bikes in Reserve</span></div>
            </div>
            <div class="tutorial-info-card">
              <div class="tutorial-info-icon">${renderIcon('magnet', 18)}</div>
              <div class="tutorial-info-copy"><strong>Magnet (G)</strong><span>Auto-match 3 bikes</span></div>
            </div>
          </div>
        `
        : activeTab === 'rules'
          ? `
            <div class="tutorial-info-grid">
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon">${renderIcon('trophy', 18)}</div>
                <div class="tutorial-info-copy"><strong>Win</strong><span>Clear All</span></div>
              </div>
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon">${renderIcon('coin', 18)}</div>
                <div class="tutorial-info-copy"><strong>Lose</strong><span>Dock 7/7</span></div>
              </div>
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon">${renderIcon('heart', 18)}</div>
                <div class="tutorial-info-copy"><strong>Lose</strong><span>0/3 Hearts</span></div>
              </div>
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon">${renderIcon('flag', 18)}</div>
                <div class="tutorial-info-copy"><strong>Lose</strong><span>00:00 Time</span></div>
              </div>
            </div>
          `
          : activeTab === 'obstacles'
          ? `
            <div class="tutorial-info-grid">
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon"><img src="./assets/obstacles/barrier.png" width="24" height="24" alt="" style="object-fit:contain;" /></div>
                <div class="tutorial-info-copy"><strong>${t('tut.barrier')}</strong><span>${t('tut.barrierSub')}</span></div>
              </div>
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon">${renderIcon('padlock', 20)}</div>
                <div class="tutorial-info-copy"><strong>${t('tut.locks')}</strong><span>${t('tut.locksSub')}</span></div>
              </div>
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon">${renderIcon('signal', 20)}</div>
                <div class="tutorial-info-copy"><strong>${t('tut.signal')}</strong><span>${t('tut.signalSub')}</span></div>
              </div>
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon">${renderIcon('tarp', 20)}</div>
                <div class="tutorial-info-copy"><strong>${t('tut.tarp')}</strong><span>${t('tut.tarpSub')}</span></div>
              </div>
            </div>
          `
          : '';

    layer.classList.remove('hidden');
    layer.innerHTML = `
      <div class="tutorial-video-card" role="dialog" aria-modal="true" aria-label="How to Play">
        <div class="tutorial-video-header">
          <h2 class="tutorial-video-title">${t('tut.title')}</h2>
        </div>
        <div class="tutorial-tabs">
          <button class="tutorial-tab-btn ${activeTab === 'basics' ? 'is-active' : ''}" data-tut-tab="basics" type="button">${t('tut.basics')}</button>
          <button class="tutorial-tab-btn ${activeTab === 'rules' ? 'is-active' : ''}" data-tut-tab="rules" type="button">${t('tut.rules')}</button>
          <button class="tutorial-tab-btn ${activeTab === 'boosters' ? 'is-active' : ''}" data-tut-tab="boosters" type="button">${t('tut.boosters')}</button>
          <button class="tutorial-tab-btn ${activeTab === 'obstacles' ? 'is-active' : ''}" data-tut-tab="obstacles" type="button">${t('tut.obstacles')}</button>
        </div>
        <div class="tutorial-canvas-wrap">
          <canvas id="tutorial-demo-canvas" class="tutorial-demo-canvas"></canvas>
        </div>
        ${cardsHtml}
        ${TAB_LEGENDS[activeTab] ? `<div class="tutorial-visual-legend">${TAB_LEGENDS[activeTab]}</div>` : ''}
        <div class="tutorial-footer-row">
          <button id="btn-tutorial-play" class="btn btn-success tutorial-play-btn" type="button">${t('tut.gotIt')}</button>
        </div>
      </div>
    `;

    const canvas = layer.querySelector('#tutorial-demo-canvas') as HTMLCanvasElement;
    startCanvasLoop(canvas);

    layer.querySelectorAll<HTMLButtonElement>('[data-tut-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deps.sfx.playUiClick();
        activeTab = btn.dataset.tutTab as TutorialTab;
        renderPopup();
      });
    });

    layer.querySelector('#btn-tutorial-play')?.addEventListener('click', () => {
      deps.sfx.playUiClick();
      close();
    });
  }

  function onLevelStarted(levelId: number): void {
    if (levelId === 1 && !deps.profile.tutorialCompleted) {
      activeTab = 'basics';
      renderPopup();
      return;
    }
    if (
      (levelId === 3 || levelId === 5 || levelId === 7 || levelId === 8 || levelId === 9 || levelId === 10) &&
      !deps.profile.seenTips.includes(`obs_${levelId}`)
    ) {
      deps.profile.seenTips.push(`obs_${levelId}`);
      deps.persistProfile();
      activeTab = 'obstacles';
      renderPopup();
    }
  }

  function resetForReplay(): void {
    deps.profile.tutorialCompleted = false;
    deps.profile.seenTips = [];
    deps.persistProfile();
  }

  return {
    onLevelStarted,
    isOpen: () => !layer.classList.contains('hidden'),
    close,
    resetForReplay,
  };
}
