import type { SoundEffects } from '../../audio/sfx.ts';
import {
  fetchClansFromDatabase,
  fetchDailyLeaderboard,
  fetchGlobalLeaderboard,
  fetchStreakRivals,
  getAllClans,
  joinClanInDatabase,
  type DailyLeaderboardEntry,
  type LeaderboardEntry,
  type LiveClanRecord,
  type StreakRivalEntry,
} from '../../services/backend-client.ts';
import { getUtcDateKey } from '../../core/daily-challenge.ts';
import {
  getStreakMultiplier,
  SCOOTER_COLLECTION,
  type PlayerProfile,
} from '../../state/player-profile.ts';
import { escapeHtml } from '../escape-html.ts';
import { renderIcon, renderScooterSkinIcon } from '../icons.ts';
import { buildClanHubCard } from './clan-hub.ts';

export type LeaderboardTab = 'weekly' | 'players' | 'teams' | 'daily';
export const LEVEL6_UNLOCK_CLEARED = 5;

export function isLevel6FeatureUnlocked(profile: PlayerProfile): boolean {
  return profile.clearedFiles.length >= LEVEL6_UNLOCK_CLEARED;
}

export function isScooterUnlocked(profile: PlayerProfile, unlockLevelIndex: number): boolean {
  return isLevel6FeatureUnlocked(profile) && profile.clearedFiles.length >= unlockLevelIndex;
}

let cachedLiveLeaderboard: LeaderboardEntry[] | null = null;
let cachedLiveClans: LiveClanRecord[] | null = null;
let cachedDailyLeaderboard: { dateKey: string; entries: DailyLeaderboardEntry[] } | null = null;

function paintDailyLeaderboard(
  entries: DailyLeaderboardEntry[],
  dateKey: string,
  profile: PlayerProfile,
  lbPodium: HTMLDivElement,
  lbList: HTMLDivElement
): void {
  const streakLine = `Daily Streak: ${profile.dailyStreak ?? 0} (Best: ${profile.dailyBestStreak ?? 0}) · UTC ${dateKey}`;
  lbPodium.innerHTML = `
    <div class="podium-pillar is-second" style="height:88px;">
      <span class="podium-rank">#2</span>
      <span class="podium-name">${escapeHtml(entries[1]?.name ?? 'Open')}</span>
      <span class="podium-pts">${entries[1] ? `${entries[1].moves} moves` : ''}</span>
    </div>
    <div class="podium-pillar is-first" style="height:114px;">
      ${renderIcon('crown', 20)}
      <span class="podium-rank">#1</span>
      <span class="podium-name">${escapeHtml(entries[0]?.name ?? 'Open')}</span>
      <span class="podium-pts">${entries[0] ? `${entries[0].moves} moves` : ''}</span>
    </div>
    <div class="podium-pillar is-third" style="height:76px;">
      <span class="podium-rank">#3</span>
      <span class="podium-name">${escapeHtml(entries[2]?.name ?? 'Open')}</span>
      <span class="podium-pts">${entries[2] ? `${entries[2].moves} moves` : ''}</span>
    </div>
  `;
  const rows =
    entries.length > 0
      ? entries
          .map(
            (e, idx) => `
        <div class="rank-item${e.isMe ? ' is-player' : ''}">
          <span>#${idx + 1} · ${escapeHtml(e.name)}${e.isMe ? ' (You)' : ''}</span>
          <span>${e.moves} moves · ${e.durationSec}s</span>
        </div>`
          )
          .join('')
      : `<div class="rank-item"><span>No Daily Challenge runs submitted yet today. Be the first rider!</span></div>`;
  lbList.innerHTML = `<div class="rank-item is-player"><span>${escapeHtml(streakLine)}</span><span>${profile.dailyLastCompletedDate === dateKey ? 'Cleared' : 'Open'}</span></div>${rows}`;
}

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

  if (activeLbTab === 'daily') {
    const todayKey = getUtcDateKey();
    const initial =
      cachedDailyLeaderboard?.dateKey === todayKey ? cachedDailyLeaderboard.entries : [];
    paintDailyLeaderboard(initial, todayKey, profile, lbPodium, lbList);
    void fetchDailyLeaderboard(profile, todayKey, 50).then(({ entries }) => {
      cachedDailyLeaderboard = { dateKey: todayKey, entries };
      if (activeLbTab === 'daily') {
        paintDailyLeaderboard(entries, todayKey, profile, lbPodium, lbList);
      }
    });
    return;
  }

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

    const hubCard = buildClanHubCard(
      currentTeam,
      profile,
      sfx,
      showToast,
      persistAndSyncProfile,
      () => {
        cachedLiveClans = null;
      }
    );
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

  const paintRivals = (raceStandings: StreakRivalEntry[]): void => {
    streakRivalsList.innerHTML = raceStandings
      .map(
        (r, idx) => `
      <div class="rank-item${r.isMe ? ' is-player' : ''}">
        <span>#${idx + 1} · ${escapeHtml(r.name)}</span>
        <span class="inline-icon-row">${renderIcon('flag', 15)}<span>${r.streak} win streak</span></span>
      </div>`
      )
      .join('');
  };

  paintRivals(
    [
      { name: 'Minh Vespa', streak: 4, isMe: false },
      { name: 'Lan Scooter', streak: 3, isMe: false },
      { name: 'Nam Cargo', streak: 2, isMe: false },
      { name: profile.playerName, streak: profile.streak, isMe: true },
    ].sort((a, b) => b.streak - a.streak)
  );

  void fetchStreakRivals(profile, 5).then((live) => {
    paintRivals(live);
  });
}
