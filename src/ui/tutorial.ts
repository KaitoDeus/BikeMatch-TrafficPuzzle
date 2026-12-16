import type { SoundEffects } from '../audio/sfx.ts';
import type { SpriteSheetManager } from '../render/spritesheet.ts';
import type { PlayerProfile } from '../state/player-profile.ts';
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
  basics: 'Tap Clear Bike → Unblock Lanes → Match 3 in Dock',
  boosters: 'Tap any booster below during gameplay when stuck',
  obstacles: 'Harder levels add Road Barriers & Garage Tunnels!',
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
        : activeTab === 'obstacles'
          ? `
            <div class="tutorial-info-grid">
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon"><img src="./assets/obstacles/barrier.svg" width="22" height="22" alt="" /></div>
                <div class="tutorial-info-copy"><strong>Road Barriers</strong><span>Permanent blocks — route around open lanes!</span></div>
              </div>
              <div class="tutorial-info-card">
                <div class="tutorial-info-icon"><img src="./assets/obstacles/garage.svg" width="22" height="22" alt="" style="transform: rotate(180deg);" /></div>
                <div class="tutorial-info-copy"><strong>Garage Tunnels</strong><span>Spawns queued bikes when exit cell clears!</span></div>
              </div>
            </div>
          `
          : '';

    layer.classList.remove('hidden');
    layer.innerHTML = `
      <div class="tutorial-video-card" role="dialog" aria-modal="true" aria-label="How to Play">
        <div class="tutorial-video-header">
          <h2 class="tutorial-video-title">How to Play</h2>
        </div>
        <div class="tutorial-tabs">
          <button class="tutorial-tab-btn ${activeTab === 'basics' ? 'is-active' : ''}" data-tut-tab="basics" type="button">Basics</button>
          <button class="tutorial-tab-btn ${activeTab === 'boosters' ? 'is-active' : ''}" data-tut-tab="boosters" type="button">Boosters</button>
          <button class="tutorial-tab-btn ${activeTab === 'obstacles' ? 'is-active' : ''}" data-tut-tab="obstacles" type="button">Obstacles</button>
        </div>
        <div class="tutorial-canvas-wrap">
          <canvas id="tutorial-demo-canvas" class="tutorial-demo-canvas"></canvas>
        </div>
        ${cardsHtml}
        <div class="tutorial-visual-legend">${TAB_LEGENDS[activeTab]}</div>
        <div class="tutorial-footer-row">
          <button id="btn-tutorial-play" class="btn btn-success tutorial-play-btn" type="button">Got It · Play!</button>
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
    if ((levelId === 3 || levelId === 5) && !deps.profile.seenTips.includes(`obs_${levelId}`)) {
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
