import type { SoundEffects } from '../../audio/sfx.ts';
import type { PlayerProfile } from '../../state/player-profile.ts';
import {
  canClaimDailyQuest,
  canClaimLoginReward,
  claimDailyQuest,
  claimLoginReward,
  DAILY_QUEST_SPECS,
  getNextLoginDay,
  LOGIN_REWARDS,
  syncDailyQuestsDate,
  type DailyQuestId,
} from '../../state/progression.ts';
import { escapeHtml } from '../escape-html.ts';
import { t } from '../i18n.ts';
import { renderIcon } from '../icons.ts';

export interface RewardsModalDeps {
  profile: PlayerProfile;
  sfx: SoundEffects;
  persistAndSyncProfile: () => void;
  setScreensInert: (isInert: boolean, hideBackground?: boolean) => void;
  showToast: (msg: string) => void;
}

export interface RewardsModalController {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
}

export function initRewardsModal(deps: RewardsModalDeps): RewardsModalController {
  let root = document.getElementById('rewards-modal') as HTMLDivElement | null;
  if (!root) {
    root = document.createElement('div');
    root.id = 'rewards-modal';
    root.className = 'overlay hidden';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'rewards-modal-title');
    document.getElementById('game-viewport')?.appendChild(root);
  }
  const modal = root;
  let openerEl: HTMLElement | null = null;

  const render = (): void => {
    syncDailyQuestsDate(deps.profile);
    const canLogin = canClaimLoginReward(deps.profile);
    const nextDay = getNextLoginDay(deps.profile);

    const loginCards = LOGIN_REWARDS.map((r) => {
      const claimed = !canLogin
        ? r.day <= (deps.profile.loginStreakDay || 0)
        : r.day < nextDay;
      const isToday = canLogin && r.day === nextDay;
      return `
        <div class="reward-day-card${claimed ? ' is-claimed' : isToday ? ' is-today' : ''}">
          <span class="reward-day-label">${escapeHtml(t(r.labelKey, { n: r.day }))}</span>
          <span class="reward-day-icon">${renderIcon(r.day === 7 ? 'gift' : r.fullHearts ? 'heart' : 'coin', 16)}</span>
          <strong class="reward-day-val">${escapeHtml(r.rewardText)}</strong>
          ${
            isToday
              ? `<button class="btn btn-sm btn-success" data-claim-login type="button">${escapeHtml(t('rewards.claim'))}</button>`
              : `<span class="reward-day-status">${escapeHtml(t(claimed ? 'rewards.claimed' : 'rewards.locked'))}</span>`
          }
        </div>
      `;
    }).join('');

    const questRows = DAILY_QUEST_SPECS.map((q) => {
      const cur = Math.min(q.target, deps.profile.dailyQuestsProgress[q.progressKey] ?? 0);
      const claimed = deps.profile.dailyQuestsClaimed.includes(q.id);
      const ready = canClaimDailyQuest(deps.profile, q.id);
      const pct = Math.round((cur / q.target) * 100);
      return `
        <div class="quest-row${claimed ? ' is-claimed' : ready ? ' is-ready' : ''}">
          <div class="quest-info">
            <div class="quest-title">${escapeHtml(t(q.labelKey))}</div>
            <div class="quest-meta">
              <div class="quest-bar"><span style="width:${pct}%"></span></div>
              <span>${cur}/${q.target} · +${q.coins} ${q.booster ? `+1 ${q.booster.kind}` : ''}</span>
            </div>
          </div>
          <button
            class="btn btn-sm ${claimed ? 'btn-secondary' : ready ? 'btn-success' : 'btn-secondary'}"
            data-claim-quest="${q.id}"
            type="button"
            ${!ready ? 'disabled' : ''}
          >${escapeHtml(t(claimed ? 'rewards.claimed' : ready ? 'rewards.claim' : 'rewards.locked'))}</button>
        </div>
      `;
    }).join('');

    modal.innerHTML = `
      <div class="rewards-shell">
        <div class="rewards-header">
          <h2 id="rewards-modal-title">${renderIcon('calendar', 18)} <span>${escapeHtml(t('rewards.title'))}</span></h2>
          <button id="btn-close-rewards" class="btn btn-danger gameplay-settings-close" type="button" aria-label="Close">
            ${renderIcon('close', 18)}
          </button>
        </div>
        <div class="rewards-section">
          <h3>${escapeHtml(t('rewards.loginHeading'))}</h3>
          <div class="reward-days-grid">${loginCards}</div>
        </div>
        <div class="rewards-section">
          <h3>${escapeHtml(t('rewards.questsHeading'))}</h3>
          <div class="quests-list">${questRows}</div>
        </div>
      </div>
    `;

    modal.querySelector('#btn-close-rewards')?.addEventListener('click', () => {
      deps.sfx.playUiClick();
      close();
    });

    modal.querySelector('[data-claim-login]')?.addEventListener('click', () => {
      const reward = claimLoginReward(deps.profile);
      if (!reward) return;
      deps.sfx.playBooster();
      deps.persistAndSyncProfile();
      deps.showToast(`Day ${reward.day}: ${reward.rewardText}!`);
      render();
    });

    modal.querySelectorAll<HTMLButtonElement>('[data-claim-quest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.dataset.claimQuest as DailyQuestId | undefined;
        if (!qid) return;
        const out = claimDailyQuest(deps.profile, qid);
        if (!out.ok) return;
        deps.sfx.playMatch();
        deps.persistAndSyncProfile();
        deps.showToast(`+${out.coins} Coins!`);
        render();
      });
    });
  };

  const open = (): void => {
    openerEl = document.activeElement as HTMLElement | null;
    deps.sfx.playUiClick();
    render();
    deps.setScreensInert(true, false);
    modal.classList.remove('hidden');
    modal.querySelector<HTMLButtonElement>('#btn-close-rewards')?.focus();
  };

  const close = (): void => {
    modal.classList.add('hidden');
    deps.setScreensInert(false);
    openerEl?.focus();
    openerEl = null;
  };

  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      e.preventDefault();
      close();
    }
  });

  return {
    open,
    close,
    isOpen: () => !modal.classList.contains('hidden'),
  };
}
