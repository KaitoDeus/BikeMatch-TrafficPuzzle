import type { SoundEffects } from '../../audio/sfx.ts';
import {
  createClanHeartRequestLive,
  createClanInDatabase,
  donateClanHeartLive,
  fetchClanHeartRequestsLive,
  fetchClanQuickChatsLive,
  getClanHeartRequests,
  getClanQuickChats,
  postClanQuickChatLive,
  saveClanHeartRequests,
  type ClanChatMessage,
  type HeartRequestItem,
  type LiveClanRecord,
} from '../../services/backend-client.ts';
import type { PlayerProfile } from '../../state/player-profile.ts';
import { escapeHtml } from '../escape-html.ts';

export function buildClanHubCard(
  currentTeam: LiveClanRecord | null,
  profile: PlayerProfile,
  sfx: SoundEffects,
  showToast: (msg: string) => void,
  persistAndSyncProfile: () => void,
  onClanCreated: () => void
): HTMLDivElement {
  const hubCard = document.createElement('div');
  hubCard.className = 'clan-hub-card';

  if (!currentTeam) {
    hubCard.innerHTML = `
      <div class="clan-hub-head">
        <strong>Create Your Own Clan (500 Coins)</strong>
        <button id="btn-create-clan" class="btn btn-primary btn-sm" type="button">Create Clan</button>
      </div>
    `;
    hubCard.querySelector('#btn-create-clan')?.addEventListener('click', () => {
      sfx.playUiClick();
      if (profile.coins < 500) {
        sfx.playBlocked();
        showToast('Need 500 Coins to create a Clan!');
        return;
      }
      const clanName = window.prompt('Enter your Clan name:', `${profile.playerName} Club`);
      if (!clanName || !clanName.trim()) return;
      const motto = window.prompt('Enter Clan motto:', 'Active riders · Daily hearts!') ?? '';
      void createClanInDatabase(profile, clanName, motto).then((created) => {
        profile.coins -= 500;
        onClanCreated();
        showToast(`Created & joined ${created.name}!`);
        persistAndSyncProfile();
      });
    });
    return hubCard;
  }

  let requests: HeartRequestItem[] = getClanHeartRequests(currentTeam.id, profile.playerName);
  let chats: ClanChatMessage[] = getClanQuickChats(currentTeam.id);
  const weekKey = new Date().toISOString().slice(0, 10);
  const clanWins = Math.min(25, 18 + (profile.totalWins ?? 0));
  const chestClaimed = profile.clanChestClaimedWeek === weekKey;

  const paintHub = (): void => {
    hubCard.innerHTML = `
      <div class="clan-hub-section">
        <div class="clan-hub-head">
          <strong>Weekend Clan Chest (${clanWins}/25 Wins)</strong>
          <button id="btn-claim-clan-chest" class="btn btn-sm ${chestClaimed ? 'btn-secondary' : 'btn-success'}" type="button" ${chestClaimed || clanWins < 18 ? 'disabled' : ''}>
            ${chestClaimed ? 'Chest Claimed' : 'Claim +500 Coins'}
          </button>
        </div>
        <div class="feature-lock-bar"><span style="width:${Math.min(100, (clanWins / 25) * 100)}%"></span></div>
      </div>
      <div class="clan-hub-section">
        <div class="clan-hub-head">
          <strong>Clan Heart Requests</strong>
          <button id="btn-request-clan-heart" class="btn btn-primary btn-sm" type="button">Request Hearts</button>
        </div>
        <div id="clan-requests-list" class="clan-mini-list">
          ${requests
            .map(
              (r) => `
            <div class="clan-mini-row">
              <span>${escapeHtml(r.requesterName)} (${r.heartsReceived}/${r.heartsNeeded} ♥)</span>
              <button data-donate-req="${escapeHtml(r.id)}" class="btn btn-sm ${r.donatedByMe || r.isMe ? 'btn-secondary' : 'btn-success'}" type="button" ${r.donatedByMe || r.isMe ? 'disabled' : ''}>
                ${r.isMe ? 'Yours' : r.donatedByMe ? 'Sent' : 'Donate +15c'}
              </button>
            </div>`
            )
            .join('')}
        </div>
      </div>
      <div class="clan-hub-section">
        <div class="clan-hub-head">
          <strong>Safe Quick-Chat</strong>
          <div class="clan-quick-btns">
            <button data-quick-chat="Need hearts for next level! 🛵" class="btn btn-secondary btn-sm" type="button">🛵 Need ♥</button>
            <button data-quick-chat="Great ride everyone! 🔥" class="btn btn-secondary btn-sm" type="button">🔥 GG</button>
            <button data-quick-chat="Let's finish the Clan Chest! 🏆" class="btn btn-secondary btn-sm" type="button">🏆 Chest</button>
          </div>
        </div>
        <div class="clan-mini-list">
          ${chats
            .slice(0, 3)
            .map(
              (c) =>
                `<div class="clan-chat-line"><strong>${escapeHtml(c.sender)}:</strong> ${escapeHtml(c.text)} <span>${escapeHtml(c.timeLabel)}</span></div>`
            )
            .join('')}
        </div>
      </div>
    `;

    hubCard.querySelector('#btn-claim-clan-chest')?.addEventListener('click', () => {
      sfx.playBooster();
      profile.clanChestClaimedWeek = weekKey;
      profile.coins += 500;
      showToast('Claimed Weekend Clan Chest: +500 Coins!');
      persistAndSyncProfile();
    });

    hubCard.querySelector('#btn-request-clan-heart')?.addEventListener('click', () => {
      sfx.playUiClick();
      void createClanHeartRequestLive(currentTeam.id, profile).then(() => {
        showToast('Heart request sent to Clanmates!');
        persistAndSyncProfile();
      });
    });

    hubCard.querySelectorAll<HTMLButtonElement>('[data-donate-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reqId = btn.dataset.donateReq;
        const target = requests.find((r) => r.id === reqId);
        if (!target || target.donatedByMe || target.isMe) return;
        void donateClanHeartLive(target.id, profile).then((res) => {
          if (!res.ok) {
            sfx.playBlocked();
            showToast(res.reason === 'already_donated' ? 'Already donated!' : 'Cannot donate right now.');
            return;
          }
          sfx.playBooster();
          target.donatedByMe = true;
          target.heartsReceived = Math.min(target.heartsNeeded, target.heartsReceived + 1);
          const reward = res.coinReward ?? 15;
          profile.coins += reward;
          profile.score += 2;
          saveClanHeartRequests(requests);
          showToast(`Sent Heart to ${target.requesterName}! +${reward} Coins`);
          persistAndSyncProfile();
        });
      });
    });

    hubCard.querySelectorAll<HTMLButtonElement>('[data-quick-chat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playUiClick();
        const msg = btn.dataset.quickChat ?? 'GG!';
        void postClanQuickChatLive(currentTeam.id, profile, msg).then((next) => {
          chats = next;
          paintHub();
          persistAndSyncProfile();
        });
      });
    });
  };

  paintHub();

  void Promise.all([
    fetchClanHeartRequestsLive(currentTeam.id, profile),
    fetchClanQuickChatsLive(currentTeam.id, profile),
  ]).then(([liveReqs, liveChats]) => {
    requests = liveReqs;
    chats = liveChats;
    paintHub();
  });

  return hubCard;
}
