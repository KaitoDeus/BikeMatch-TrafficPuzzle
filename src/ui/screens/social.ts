import type { SoundEffects } from '../../audio/sfx.ts';
import {
  createClanInDatabase,
  fetchClansFromDatabase,
  fetchGlobalLeaderboard,
  getAllClans,
  getClanHeartRequests,
  getClanQuickChats,
  joinClanInDatabase,
  postClanQuickChat,
  saveClanHeartRequests,
  type LeaderboardEntry,
  type LiveClanRecord,
} from '../../services/backend-client.ts';
import {
  getStreakMultiplier,
  SCOOTER_COLLECTION,
  type PlayerProfile,
} from '../../state/player-profile.ts';
import { escapeHtml } from '../escape-html.ts';
import { renderIcon, renderScooterSkinIcon } from '../icons.ts';

export type LeaderboardTab = 'weekly' | 'players' | 'teams';
export const LEVEL6_UNLOCK_CLEARED = 5;

export function isLevel6FeatureUnlocked(profile: PlayerProfile): boolean {
  return profile.clearedFiles.length >= LEVEL6_UNLOCK_CLEARED;
}

export function isScooterUnlocked(profile: PlayerProfile, unlockLevelIndex: number): boolean {
  return isLevel6FeatureUnlocked(profile) && profile.clearedFiles.length >= unlockLevelIndex;
}

let cachedLiveLeaderboard: LeaderboardEntry[] | null = null;
let cachedLiveClans: LiveClanRecord[] | null = null;

function paintPlayerLeaderboard(
  combined: LeaderboardEntry[],
  lbPodium: HTMLDivElement,
  lbList: HTMLDivElement
): void {
  lbPodium.innerHTML = `
    <div class="podium-pillar is-second" style="height:92px;">
      <span class="podium-rank">#2</span>
      <span class="podium-name">${escapeHtml(combined[1]?.name ?? '—')}</span>
      <span class="podium-pts">${combined[1] ? `${combined[1].score} pts` : '—'}</span>
    </div>
    <div class="podium-pillar is-first" style="height:118px;">
      ${renderIcon('crown', 20)}
      <span class="podium-rank">#1</span>
      <span class="podium-name">${escapeHtml(combined[0]?.name ?? '—')}</span>
      <span class="podium-pts">${combined[0] ? `${combined[0].score} pts` : '—'}</span>
    </div>
    <div class="podium-pillar is-third" style="height:80px;">
      <span class="podium-rank">#3</span>
      <span class="podium-name">${escapeHtml(combined[2]?.name ?? '—')}</span>
      <span class="podium-pts">${combined[2] ? `${combined[2].score} pts` : '—'}</span>
    </div>
  `;

  lbList.innerHTML = combined
    .map(
      (entry, idx) => `
    <div class="rank-item${entry.isMe ? ' is-player' : ''}">
      <span>#${idx + 1} · ${escapeHtml(entry.name)}${entry.isMe ? ' (You)' : ''}</span>
      <span class="inline-icon-row">${idx < 2 ? `${renderIcon('coin', 14)}<span>${idx === 0 ? 500 : 250}</span> · ` : ''}<span>${entry.score} pts</span></span>
    </div>`
    )
    .join('');
}

function paintTeamLeaderboard(
  clans: LiveClanRecord[],
  profile: PlayerProfile,
  lbPodium: HTMLDivElement,
  lbList: HTMLDivElement
): void {
  const entries = clans
    .map((c) => ({
      name: c.name,
      score: c.totalScore,
      memberCount: c.memberCount,
      isMe: profile.teamId === c.id || profile.teamId === c.slug,
    }))
    .sort((a, b) => b.score - a.score || b.memberCount - a.memberCount);

  lbPodium.innerHTML = `
    <div class="podium-pillar is-second" style="height:92px;">
      <span class="podium-rank">#2</span>
      <span class="podium-name">${escapeHtml(entries[1]?.name ?? '—')}</span>
      <span class="podium-pts">${entries[1] ? `${entries[1].score} pts` : '—'}</span>
    </div>
    <div class="podium-pillar is-first" style="height:118px;">
      ${renderIcon('crown', 20)}
      <span class="podium-rank">#1</span>
      <span class="podium-name">${escapeHtml(entries[0]?.name ?? '—')}</span>
      <span class="podium-pts">${entries[0] ? `${entries[0].score} pts` : '—'}</span>
    </div>
    <div class="podium-pillar is-third" style="height:80px;">
      <span class="podium-rank">#3</span>
      <span class="podium-name">${escapeHtml(entries[2]?.name ?? '—')}</span>
      <span class="podium-pts">${entries[2] ? `${entries[2].score} pts` : '—'}</span>
    </div>
  `;
  lbList.innerHTML = entries
    .map(
      (e, i) => `
    <div class="rank-item${e.isMe ? ' is-player' : ''}">
      <span class="inline-icon-row">${renderIcon('team', 16)}<span>#${i + 1} · ${escapeHtml(e.name)} (${e.memberCount}/30)${e.isMe ? ' (Your Team)' : ''}</span></span>
      <span>${e.score} pts</span>
    </div>`
    )
    .join('');
}

export function renderLeaderboardView(
  profile: PlayerProfile,
  activeLbTab: LeaderboardTab,
  lbPodium: HTMLDivElement,
  lbList: HTMLDivElement
): void {
  document.querySelectorAll<HTMLButtonElement>('[data-lb-tab]').forEach((btn) => {
    const isCurrent = btn.dataset.lbTab === activeLbTab;
    btn.className = `btn ${isCurrent ? 'btn-primary' : 'btn-secondary'}`;
  });

  const playerScore = profile.score + profile.clearedFiles.length * 3;

  if (activeLbTab === 'teams') {
    const fallbackClans: LiveClanRecord[] =
      cachedLiveClans ??
      getAllClans().map((t) => ({
        id: t.id,
        slug: t.id,
        name: t.name,
        motto: t.motto,
        badge: t.badge,
        maxMembers: 30,
        memberCount: profile.teamId === t.id ? 1 : 0,
        totalScore: profile.teamId === t.id ? playerScore : 0,
      }));
    paintTeamLeaderboard(fallbackClans, profile, lbPodium, lbList);
    void fetchClansFromDatabase(profile).then((clans) => {
      cachedLiveClans = clans;
      if (activeLbTab === 'teams') {
        paintTeamLeaderboard(clans, profile, lbPodium, lbList);
      }
    });
    return;
  }

  const initialEntries: LeaderboardEntry[] = cachedLiveLeaderboard ?? [
    {
      id: profile.userId,
      name: profile.playerName,
      score: playerScore,
      firstTryWins: profile.firstTryWins ?? 0,
      totalWins: profile.totalWins ?? 0,
      clanId: profile.teamId,
      isMe: true,
    },
  ];
  paintPlayerLeaderboard(initialEntries, lbPodium, lbList);

  void fetchGlobalLeaderboard(profile, 50).then(({ entries }) => {
    cachedLiveLeaderboard = entries;
    if (activeLbTab === 'weekly' || activeLbTab === 'players') {
      paintPlayerLeaderboard(entries, lbPodium, lbList);
    }
  });
}

export function renderTeamsView(
  profile: PlayerProfile,
  sfx: SoundEffects,
  teamStatusTitle: HTMLHeadingElement,
  teamStatusDesc: HTMLParagraphElement,
  btnTeamGift: HTMLButtonElement,
  teamsList: HTMLDivElement,
  showToast: (msg: string) => void,
  persistAndSyncProfile: () => void,
  searchQuery = '',
  onGoPlay?: () => void
): void {
  const searchInput = document.getElementById('teams-search-input') as HTMLInputElement | null;
  if (!isLevel6FeatureUnlocked(profile)) {
    teamStatusTitle.textContent = 'Rider Teams · Locked';
    teamStatusDesc.textContent = `Clear 5 levels to reach Level 6 (${profile.clearedFiles.length}/${LEVEL6_UNLOCK_CLEARED} cleared).`;
    btnTeamGift.disabled = true;
    btnTeamGift.innerHTML = `${renderIcon('lock', 16)}<span>Unlock at Level 6</span>`;
    if (searchInput) searchInput.style.display = 'none';
    teamsList.innerHTML = `
      <div class="feature-lock-card">
        <div class="feature-lock-icon">${renderIcon('lock', 36)}</div>
        <h3>Teams Unlock at Level 6</h3>
        <p>Progress: <strong>${profile.clearedFiles.length} / ${LEVEL6_UNLOCK_CLEARED}</strong> levels cleared</p>
        <div class="feature-lock-bar"><span style="width:${Math.min(100, (profile.clearedFiles.length / LEVEL6_UNLOCK_CLEARED) * 100)}%"></span></div>
        <button id="btn-teams-lock-play" class="btn btn-success btn-sm" type="button">Play Next Level</button>
      </div>
    `;
    teamsList.querySelector('#btn-teams-lock-play')?.addEventListener('click', () => {
      sfx.playUiClick();
      onGoPlay?.();
    });
    return;
  }

  if (searchInput) searchInput.style.display = '';
  const renderClansIntoDom = (allClans: LiveClanRecord[]): void => {
    const currentTeam =
      allClans.find((t) => t.id === profile.teamId || t.slug === profile.teamId) ?? null;
    if (currentTeam) {
      teamStatusTitle.textContent = `Current Team: ${currentTeam.name}`;
      teamStatusDesc.textContent = currentTeam.motto;
      btnTeamGift.disabled = profile.teamGiftClaimed;
      btnTeamGift.innerHTML = profile.teamGiftClaimed
        ? `${renderIcon('check', 16)}<span>Daily Team Gift Claimed</span>`
        : `${renderIcon('gift', 18)}<span>Claim Team Gift (+80 Coins & Full Hearts)</span>`;
    } else {
      teamStatusTitle.textContent = 'You have not joined a Team yet!';
      teamStatusDesc.textContent =
        'Search, join, or create a Clan below to unlock Heart Requests & Chest.';
      btnTeamGift.disabled = true;
      btnTeamGift.innerHTML = `${renderIcon('lock', 16)}<span>Join a Team to unlock Gift</span>`;
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = allClans.filter(
      (t) =>
        q.length === 0 ||
        t.name.toLowerCase().includes(q) ||
        t.motto.toLowerCase().includes(q)
    );

    teamsList.innerHTML = '';

    const hubCard = document.createElement('div');
    hubCard.className = 'clan-hub-card';
    if (currentTeam) {
      const requests = getClanHeartRequests(currentTeam.id, profile.playerName);
      const chats = getClanQuickChats(currentTeam.id);
      const weekKey = new Date().toISOString().slice(0, 10);
      const clanWins = Math.min(25, 18 + (profile.totalWins ?? 0));
      const chestClaimed = profile.clanChestClaimedWeek === weekKey;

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
            .map((c) => `<div class="clan-chat-line"><strong>${escapeHtml(c.sender)}:</strong> ${escapeHtml(c.text)} <span>${escapeHtml(c.timeLabel)}</span></div>`)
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
        const next = requests.filter((r) => !r.isMe);
        next.unshift({
          id: `${currentTeam.id}-me`,
          clanId: currentTeam.id,
          requesterName: profile.playerName,
          heartsReceived: 0,
          heartsNeeded: 5,
          isMe: true,
          donatedByMe: false,
        });
        saveClanHeartRequests(next);
        showToast('Heart request sent to Clanmates!');
        persistAndSyncProfile();
      });

      hubCard.querySelectorAll<HTMLButtonElement>('[data-donate-req]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const reqId = btn.dataset.donateReq;
          const target = requests.find((r) => r.id === reqId);
          if (!target || target.donatedByMe || target.isMe) return;
          sfx.playBooster();
          target.donatedByMe = true;
          target.heartsReceived = Math.min(target.heartsNeeded, target.heartsReceived + 1);
          profile.coins += 15;
          profile.score += 2;
          saveClanHeartRequests(requests);
          showToast(`Sent Heart to ${target.requesterName}! +15 Coins`);
          persistAndSyncProfile();
        });
      });

      hubCard.querySelectorAll<HTMLButtonElement>('[data-quick-chat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sfx.playUiClick();
          const msg = btn.dataset.quickChat ?? 'GG!';
          postClanQuickChat(currentTeam.id, profile.playerName, msg);
          persistAndSyncProfile();
        });
      });
    } else {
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
          cachedLiveClans = null;
          showToast(`Created & joined ${created.name}!`);
          persistAndSyncProfile();
        });
      });
    }
    teamsList.appendChild(hubCard);

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'rank-item';
      empty.innerHTML = `<span>No teams matching "${escapeHtml(searchQuery)}"</span>`;
      teamsList.appendChild(empty);
      return;
    }

    for (const team of filtered) {
      const joined = profile.teamId === team.id || profile.teamId === team.slug;
      const row = document.createElement('div');
      row.className = `rank-item${joined ? ' is-player' : ''}`;
      row.innerHTML = `
        <div class="text-left">
          <div class="inline-icon-row">${renderIcon('team', 16)}<strong>${escapeHtml(team.name)}</strong><span class="text-slate-700 font-semibold text-sm">(${team.memberCount}/${team.maxMembers} members)</span></div>
          <div class="text-xs font-semibold text-slate-600 mt-0.5">${escapeHtml(team.motto)}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn btn-sm ${joined ? 'btn-secondary' : 'btn-success'}`;
      btn.textContent = joined ? 'Joined' : 'Join';
      btn.addEventListener('click', () => {
        sfx.playUiClick();
        if (!joined) {
          void joinClanInDatabase(profile, team.id).then(() => {
            cachedLiveClans = null;
            showToast(`Joined ${team.name}!`);
            persistAndSyncProfile();
          });
        }
      });
      row.appendChild(btn);
      teamsList.appendChild(row);
    }
  };

  const initialClans: LiveClanRecord[] =
    cachedLiveClans ??
    getAllClans().map((t) => ({
      id: t.id,
      slug: t.id,
      name: t.name,
      motto: t.motto,
      badge: t.badge,
      maxMembers: 30,
      memberCount: profile.teamId === t.id ? 1 : 0,
      totalScore: 0,
    }));
  renderClansIntoDom(initialClans);

  void fetchClansFromDatabase(profile).then((liveClans) => {
    cachedLiveClans = liveClans;
    renderClansIntoDom(liveClans);
  });
}

export function renderCollectionView(
  profile: PlayerProfile,
  sfx: SoundEffects,
  collectionGrid: HTMLDivElement,
  onEquipIndex: (idx: number) => void,
  showToast: (msg: string) => void,
  persistAndSyncProfile: () => void,
  onGoPlay?: () => void
): void {
  collectionGrid.innerHTML = '';
  if (!isLevel6FeatureUnlocked(profile)) {
    collectionGrid.innerHTML = `
      <div class="feature-lock-card" style="grid-column: 1 / -1;">
        <div class="feature-lock-icon">${renderIcon('lock', 36)}</div>
        <h3>Skin Collections Unlock at Level 6</h3>
        <p>Progress: <strong>${profile.clearedFiles.length} / ${LEVEL6_UNLOCK_CLEARED}</strong> levels cleared</p>
        <div class="feature-lock-bar"><span style="width:${Math.min(100, (profile.clearedFiles.length / LEVEL6_UNLOCK_CLEARED) * 100)}%"></span></div>
        <button id="btn-collection-lock-play" class="btn btn-success btn-sm" type="button">Play Next Level</button>
      </div>
    `;
    collectionGrid.querySelector('#btn-collection-lock-play')?.addEventListener('click', () => {
      sfx.playUiClick();
      onGoPlay?.();
    });
    return;
  }
  SCOOTER_COLLECTION.forEach((card, idx) => {
    const unlocked = isScooterUnlocked(profile, card.unlockLevelIndex);
    const equipped = profile.equippedScooter === card.id;

    const el = document.createElement('div');
    el.className = `scooter-card${unlocked ? (equipped ? ' is-equipped' : '') : ' is-locked'}`;
    el.innerHTML = `
      <div class="scooter-preview-box">
        ${renderScooterSkinIcon(card.id, 64)}
      </div>
      <strong>${card.name}</strong>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn-sm ${
      !unlocked ? 'btn-secondary' : equipped ? 'btn-success' : 'btn-primary'
    }`;
    btn.disabled = !unlocked;
    btn.innerHTML = !unlocked
      ? `${renderIcon('lock', 14)}<span>Locked</span>`
      : equipped
        ? `${renderIcon('check', 14)}<span>Equipped</span>`
        : 'Equip';
    btn.addEventListener('click', () => {
      if (!unlocked) return;
      sfx.playUiClick();
      profile.equippedScooter = card.id;
      onEquipIndex(idx);
      showToast(`Equipped ${card.name}!`);
      persistAndSyncProfile();
    });

    el.appendChild(btn);
    collectionGrid.appendChild(el);
  });
}

export function renderStreakView(
  profile: PlayerProfile,
  streakSummaryText: HTMLParagraphElement,
  streakTiersRow: HTMLDivElement,
  streakRivalsList: HTMLDivElement
): void {
  const mult = getStreakMultiplier(profile.streak);
  streakSummaryText.textContent = `Current Streak: ${profile.streak} win(s) (Best: ${profile.bestStreak}) · Multiplier: x${mult}`;

  const tiers = [
    { need: 1, label: 'x1' },
    { need: 2, label: 'x2' },
    { need: 3, label: 'x5' },
    { need: 4, label: 'x10' },
    { need: 5, label: 'x25' },
  ];
  streakTiersRow.innerHTML = tiers
    .map(
      (t) =>
        `<span class="tier-chip${profile.streak >= t.need ? ' is-reached' : ''}">${t.label} (${t.need} wins)</span>`
    )
    .join('');

  const raceStandings = [
    { name: 'Minh Vespa', streak: 4, isMe: false },
    { name: 'Lan Scooter', streak: 3, isMe: false },
    { name: 'Nam Cargo', streak: 2, isMe: false },
    { name: profile.playerName, streak: profile.streak, isMe: true },
  ].sort((a, b) => b.streak - a.streak);

  streakRivalsList.innerHTML = raceStandings
    .map(
      (r, idx) => `
    <div class="rank-item${r.isMe ? ' is-player' : ''}">
      <span>#${idx + 1} · ${escapeHtml(r.name)}</span>
      <span class="inline-icon-row">${renderIcon('flag', 15)}<span>${r.streak} win streak</span></span>
    </div>`
    )
    .join('');
}
