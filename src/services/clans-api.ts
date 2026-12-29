import { TEAMS_CATALOG, type PlayerProfile, type TeamSpec } from '../state/player-profile.ts';
import { syncProfileToCloud } from './cloud-save.ts';
import { ensureSupabaseSession, getCloudConfig } from './supabase-auth.ts';

const CUSTOM_CLANS_KEY = 'bike_match_custom_clans_v1';
const CLAN_REQUESTS_KEY = 'bike_match_clan_heart_requests_v1';
const CLAN_CHAT_KEY = 'bike_match_clan_quick_chat_v1';

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  firstTryWins: number;
  totalWins: number;
  clanId: string | null;
  isMe: boolean;
}

export interface LiveClanRecord {
  id: string;
  slug: string;
  name: string;
  motto: string;
  badge: string;
  maxMembers: number;
  memberCount: number;
  totalScore: number;
}

export interface HeartRequestItem {
  id: string;
  clanId: string;
  requesterName: string;
  heartsReceived: number;
  heartsNeeded: number;
  isMe: boolean;
  donatedByMe: boolean;
}

export interface ClanChatMessage {
  id: string;
  sender: string;
  text: string;
  timeLabel: string;
}

export interface StreakRivalEntry {
  name: string;
  streak: number;
  isMe: boolean;
}

export interface DailyLeaderboardEntry {
  userId: string;
  name: string;
  moves: number;
  durationSec: number;
  isMe: boolean;
}

export async function fetchDailyLeaderboard(
  profile: PlayerProfile,
  dateKey: string,
  limit = 50
): Promise<{ entries: DailyLeaderboardEntry[]; isLive: boolean }> {
  const cfg = getCloudConfig();
  if (cfg.enabled) {
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/get_daily_leaderboard`, {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_challenge_date: dateKey, p_limit: limit }),
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          user_id: string;
          player_name: string;
          moves: number;
          duration_sec: number;
        }>;
        const entries: DailyLeaderboardEntry[] = rows.map((r) => ({
          userId: r.user_id,
          name: r.player_name || 'Rider',
          moves: Number(r.moves ?? 0),
          durationSec: Number(r.duration_sec ?? 0),
          isMe: r.user_id === profile.userId,
        }));
        entries.sort((a, b) => a.moves - b.moves || a.durationSec - b.durationSec);
        return { entries, isLive: true };
      }
    } catch {
      // Offline fallback below
    }
  }
  return { entries: [], isLive: false };
}

export async function submitDailyChallengeScore(
  profile: PlayerProfile,
  dateKey: string,
  moves: number,
  durationSec: number
): Promise<boolean> {
  const cfg = getCloudConfig();
  if (!cfg.enabled) return false;
  const cleanMoves = Math.max(1, Math.round(moves));
  const cleanDur = Math.max(1, Math.round(durationSec));
  try {
    const token = await ensureSupabaseSession(profile);
    if (!token) return false;
    await syncProfileToCloud(profile);

    // Check existing score so replays only overwrite when strictly better (fewer moves, or faster tiebreak)
    const getRes = await fetch(
      `${cfg.supabaseUrl}/rest/v1/daily_challenge_scores?challenge_date=eq.${encodeURIComponent(dateKey)}&user_id=eq.${encodeURIComponent(profile.userId)}&select=id,moves,duration_sec`,
      {
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (getRes.ok) {
      const existing = (await getRes.json()) as Array<{
        id: string;
        moves: number;
        duration_sec: number;
      }>;
      if (existing.length > 0) {
        const cur = existing[0];
        const isBetter =
          cleanMoves < cur.moves || (cleanMoves === cur.moves && cleanDur < cur.duration_sec);
        if (!isBetter) return true;
        const patchRes = await fetch(
          `${cfg.supabaseUrl}/rest/v1/daily_challenge_scores?id=eq.${encodeURIComponent(cur.id)}`,
          {
            method: 'PATCH',
            headers: {
              apikey: cfg.supabaseAnonKey,
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              player_name: profile.playerName.slice(0, 32) || 'Rider',
              moves: cleanMoves,
              duration_sec: cleanDur,
            }),
          }
        );
        return patchRes.ok;
      }
    }

    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/daily_challenge_scores`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates',
      },
      body: JSON.stringify({
        user_id: profile.userId,
        challenge_date: dateKey,
        player_name: profile.playerName.slice(0, 32) || 'Rider',
        moves: cleanMoves,
        duration_sec: cleanDur,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchGlobalLeaderboard(
  profile: PlayerProfile,
  limit = 50
): Promise<{ entries: LeaderboardEntry[]; isLive: boolean }> {
  const cfg = getCloudConfig();
  const localPlayerScore = profile.score + profile.clearedFiles.length * 3;

  if (cfg.enabled) {
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/get_global_leaderboard`, {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_limit: limit }),
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          id: string;
          player_name: string;
          score: number;
          first_try_wins: number;
          total_wins: number;
          clan_id: string | null;
        }>;
        const entries: LeaderboardEntry[] = rows.map((r) => ({
          id: r.id,
          name: r.player_name || 'Rider',
          score: r.score ?? 0,
          firstTryWins: r.first_try_wins ?? 0,
          totalWins: r.total_wins ?? 0,
          clanId: r.clan_id ?? null,
          isMe: r.id === profile.userId,
        }));
        if (!entries.some((e) => e.isMe)) {
          entries.push({
            id: profile.userId,
            name: profile.playerName,
            score: localPlayerScore,
            firstTryWins: profile.firstTryWins ?? 0,
            totalWins: profile.totalWins ?? 0,
            clanId: profile.teamId,
            isMe: true,
          });
        }
        entries.sort((a, b) => b.score - a.score || b.firstTryWins - a.firstTryWins);
        return { entries, isLive: true };
      }
    } catch {
      // Fall back to local player entry when offline
    }
  }

  return {
    entries: [
      {
        id: profile.userId,
        name: profile.playerName,
        score: localPlayerScore,
        firstTryWins: profile.firstTryWins ?? 0,
        totalWins: profile.totalWins ?? 0,
        clanId: profile.teamId,
        isMe: true,
      },
    ],
    isLive: false,
  };
}

export function subscribeLeaderboardRealtime(onUpdate: () => void): () => void {
  const cfg = getCloudConfig();
  if (!cfg.enabled || typeof WebSocket === 'undefined') {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let heartbeatId: number | null = null;
  let refCounter = 1;

  try {
    const wsBase = cfg.supabaseUrl.replace(/^http/, 'ws');
    const wsUrl = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.supabaseAnonKey)}&vsn=1.0.0`;
    ws = new WebSocket(wsUrl);

    ws.addEventListener('open', () => {
      if (closed || !ws) return;
      ws.send(
        JSON.stringify({
          topic: 'realtime:public:social',
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: [
                { event: '*', schema: 'public', table: 'player_profiles' },
                { event: '*', schema: 'public', table: 'clans' },
                { event: '*', schema: 'public', table: 'clan_members' },
                { event: '*', schema: 'public', table: 'clan_heart_requests' },
                { event: '*', schema: 'public', table: 'clan_quick_chats' },
              ],
            },
          },
          ref: String(refCounter++),
        })
      );

      heartbeatId = window.setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: String(refCounter++),
            })
          );
        }
      }, 25000);
    });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { event?: string };
        if (msg.event === 'postgres_changes') {
          onUpdate();
        }
      } catch {
        // Ignore malformed frame
      }
    });
  } catch {
    // Ignore WS setup failure
  }

  return () => {
    closed = true;
    if (heartbeatId !== null) window.clearInterval(heartbeatId);
    if (ws && ws.readyState <= WebSocket.OPEN) {
      ws.close();
    }
  };
}

export async function fetchClansFromDatabase(profile: PlayerProfile): Promise<LiveClanRecord[]> {
  const cfg = getCloudConfig();
  const playerScore = profile.score + profile.clearedFiles.length * 3;

  if (cfg.enabled) {
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/get_clans_leaderboard`, {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          id: string;
          slug: string;
          name: string;
          motto: string;
          badge: string;
          max_members: number;
          member_count: number;
          total_score: number;
        }>;
        if (rows.length > 0) {
          return rows.map((r) => ({
            id: r.id,
            slug: r.slug,
            name: r.name,
            motto: r.motto,
            badge: r.badge || '🛵',
            maxMembers: r.max_members || 30,
            memberCount: Number(r.member_count ?? 0),
            totalScore: Number(r.total_score ?? 0),
          }));
        }
      }
    } catch {
      // Fall back to local catalog below
    }
  }

  return getAllClans().map((t) => {
    const joined = profile.teamId === t.id;
    return {
      id: t.id,
      slug: t.id,
      name: t.name,
      motto: t.motto,
      badge: t.badge,
      maxMembers: 30,
      memberCount: joined ? 1 : 0,
      totalScore: joined ? playerScore : 0,
    };
  });
}

export async function joinClanInDatabase(profile: PlayerProfile, clanId: string): Promise<boolean> {
  const cfg = getCloudConfig();
  profile.teamId = clanId;
  if (!cfg.enabled) return true;

  try {
    const token = await ensureSupabaseSession(profile);
    if (!token) return false;
    await syncProfileToCloud(profile);
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/clan_members`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates',
      },
      body: JSON.stringify({
        clan_id: clanId,
        user_id: profile.userId,
        role: 'member',
        weekly_points: profile.score,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createClanInDatabase(
  profile: PlayerProfile,
  name: string,
  motto: string
): Promise<LiveClanRecord> {
  const cfg = getCloudConfig();
  const cleanName = name.trim().slice(0, 24) || 'Vietnam Riders';
  const cleanMotto = motto.trim().slice(0, 56) || 'New clan · Active daily heart gifts';
  const slug = `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'clan'}-${Date.now().toString(36)}`;

  if (cfg.enabled) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        await syncProfileToCloud(profile);
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/clans`, {
          method: 'POST',
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: JSON.stringify({
            slug,
            name: cleanName,
            motto: cleanMotto,
            badge: '🏁',
            min_level: 6,
            max_members: 30,
            owner_id: profile.userId,
          }),
        });
        if (res.ok) {
          const rows = (await res.json()) as Array<{
            id: string;
            slug: string;
            name: string;
            motto: string;
            badge: string;
            max_members: number;
          }>;
          const created = rows[0];
          if (created) {
            await joinClanInDatabase(profile, created.id);
            return {
              id: created.id,
              slug: created.slug,
              name: created.name,
              motto: created.motto,
              badge: created.badge || '🏁',
              maxMembers: created.max_members || 30,
              memberCount: 1,
              totalScore: profile.score + profile.clearedFiles.length * 3,
            };
          }
        }
      }
    } catch {
      // Fall back to local clan creation below
    }
  }

  const localClan = createCustomClan(cleanName, cleanMotto);
  profile.teamId = localClan.id;
  return {
    id: localClan.id,
    slug: localClan.id,
    name: localClan.name,
    motto: localClan.motto,
    badge: localClan.badge,
    maxMembers: 30,
    memberCount: 1,
    totalScore: profile.score + profile.clearedFiles.length * 3,
  };
}

export function getAllClans(): TeamSpec[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CLANS_KEY);
    const custom = raw ? (JSON.parse(raw) as TeamSpec[]) : [];
    return [...custom, ...TEAMS_CATALOG];
  } catch {
    return [...TEAMS_CATALOG];
  }
}

export function createCustomClan(name: string, motto: string): TeamSpec {
  const cleanName = name.trim().slice(0, 24) || 'Vietnam Riders';
  const cleanMotto = motto.trim().slice(0, 56) || 'New clan · Active daily heart gifts';
  const slug = `custom-${Date.now().toString(36)}`;
  const clan: TeamSpec = {
    id: slug,
    name: cleanName,
    motto: cleanMotto,
    members: 1,
    baseScore: 0,
    badge: '🏁',
  };
  try {
    const raw = localStorage.getItem(CUSTOM_CLANS_KEY);
    const custom = raw ? (JSON.parse(raw) as TeamSpec[]) : [];
    custom.unshift(clan);
    localStorage.setItem(CUSTOM_CLANS_KEY, JSON.stringify(custom));
  } catch {
    // Ignore storage error
  }
  return clan;
}

export function getClanHeartRequests(clanId: string, playerName: string): HeartRequestItem[] {
  try {
    const raw = localStorage.getItem(CLAN_REQUESTS_KEY);
    const all = raw ? (JSON.parse(raw) as HeartRequestItem[]) : [];
    const matching = all.filter((r) => r.clanId === clanId);
    if (matching.length > 0) return matching;
  } catch {
    // Seed default teammates' requests below
  }

  const seeded: HeartRequestItem[] = [
    {
      id: `${clanId}-req-1`,
      clanId,
      requesterName: 'Minh Vespa',
      heartsReceived: 2,
      heartsNeeded: 5,
      isMe: false,
      donatedByMe: false,
    },
    {
      id: `${clanId}-req-2`,
      clanId,
      requesterName: 'Lan Scooter',
      heartsReceived: 4,
      heartsNeeded: 5,
      isMe: false,
      donatedByMe: false,
    },
  ];
  if (playerName) {
    saveClanHeartRequests(seeded);
  }
  return seeded;
}

export function saveClanHeartRequests(items: HeartRequestItem[]): void {
  try {
    localStorage.setItem(CLAN_REQUESTS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage error
  }
}

export function getClanQuickChats(clanId: string): ClanChatMessage[] {
  try {
    const raw = localStorage.getItem(CLAN_CHAT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ClanChatMessage[]>) : {};
    if (Array.isArray(map[clanId]) && map[clanId].length > 0) {
      return map[clanId];
    }
  } catch {
    // Seed below
  }
  return [
    { id: 'c1', sender: 'Minh Vespa', text: 'Need hearts for Level 6! 🛵', timeLabel: '2m ago' },
    { id: 'c2', sender: 'Lan Scooter', text: 'Weekend Clan Chest almost ready! 🏆', timeLabel: 'Just now' },
  ];
}

export async function fetchStreakRivals(
  profile: PlayerProfile,
  limit = 5
): Promise<StreakRivalEntry[]> {
  const cfg = getCloudConfig();
  if (cfg.enabled) {
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/get_streak_rivals`, {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_limit: limit }),
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          id: string;
          player_name: string;
          streak: number;
        }>;
        if (rows.length > 0) {
          const entries: StreakRivalEntry[] = rows.map((r) => ({
            name: r.player_name || 'Rider',
            streak: Number(r.streak ?? 0),
            isMe: r.id === profile.userId,
          }));
          if (!entries.some((e) => e.isMe)) {
            entries.push({ name: profile.playerName, streak: profile.streak, isMe: true });
          }
          entries.sort((a, b) => b.streak - a.streak);
          return entries;
        }
      }
    } catch {
      // Offline fallback below
    }
  }

  return [
    { name: 'Minh Vespa', streak: 4, isMe: false },
    { name: 'Lan Scooter', streak: 3, isMe: false },
    { name: 'Nam Cargo', streak: 2, isMe: false },
    { name: profile.playerName, streak: profile.streak, isMe: true },
  ].sort((a, b) => b.streak - a.streak);
}

export async function fetchClanHeartRequestsLive(
  clanId: string,
  profile: PlayerProfile
): Promise<HeartRequestItem[]> {
  const cfg = getCloudConfig();
  if (cfg.enabled) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/clan_heart_requests?clan_id=eq.${encodeURIComponent(clanId)}&order=created_at.desc&limit=10`,
          {
            headers: {
              apikey: cfg.supabaseAnonKey,
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (res.ok) {
          const rows = (await res.json()) as Array<{
            id: string;
            clan_id: string;
            requester_id: string;
            requester_name: string;
            hearts_received: number;
            hearts_needed: number;
          }>;
          const donRes = await fetch(
            `${cfg.supabaseUrl}/rest/v1/clan_heart_donations?donor_id=eq.${encodeURIComponent(profile.userId)}&select=request_id`,
            {
              headers: {
                apikey: cfg.supabaseAnonKey,
                Authorization: `Bearer ${token}`,
              },
            }
          );
          const donatedIds = new Set<string>();
          if (donRes.ok) {
            const dRows = (await donRes.json()) as Array<{ request_id: string }>;
            for (const d of dRows) donatedIds.add(d.request_id);
          }
          if (rows.length > 0) {
            return rows.map((r) => ({
              id: r.id,
              clanId: r.clan_id,
              requesterName: r.requester_name || 'Rider',
              heartsReceived: Number(r.hearts_received ?? 0),
              heartsNeeded: Number(r.hearts_needed ?? 5),
              isMe: r.requester_id === profile.userId,
              donatedByMe: donatedIds.has(r.id),
            }));
          }
        }
      }
    } catch {
      // Fall back to local cache
    }
  }
  return getClanHeartRequests(clanId, profile.playerName);
}

export async function createClanHeartRequestLive(
  clanId: string,
  profile: PlayerProfile
): Promise<boolean> {
  const cfg = getCloudConfig();
  if (cfg.enabled) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/clan_heart_requests`, {
          method: 'POST',
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            clan_id: clanId,
            requester_id: profile.userId,
            requester_name: profile.playerName.slice(0, 32) || 'Rider',
            hearts_received: 0,
            hearts_needed: 5,
          }),
        });
        if (res.ok) return true;
      }
    } catch {
      // Fall back to local cache
    }
  }
  const next = getClanHeartRequests(clanId, profile.playerName).filter((r) => !r.isMe);
  next.unshift({
    id: `${clanId}-me`,
    clanId,
    requesterName: profile.playerName,
    heartsReceived: 0,
    heartsNeeded: 5,
    isMe: true,
    donatedByMe: false,
  });
  saveClanHeartRequests(next);
  return true;
}

export async function donateClanHeartLive(
  requestId: string,
  profile: PlayerProfile
): Promise<{ ok: boolean; reason?: string; coinReward?: number }> {
  const cfg = getCloudConfig();
  if (cfg.enabled && /^[0-9a-f-]{36}$/i.test(requestId)) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/donate_clan_heart`, {
          method: 'POST',
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ p_request_id: requestId }),
        });
        if (res.ok) {
          const out = (await res.json()) as {
            ok: boolean;
            reason?: string;
            coin_reward?: number;
          };
          return { ok: out.ok, reason: out.reason, coinReward: out.coin_reward };
        }
      }
    } catch {
      // Offline fallback below
    }
  }
  return { ok: true, coinReward: 15 };
}

export async function fetchClanQuickChatsLive(
  clanId: string,
  profile: PlayerProfile
): Promise<ClanChatMessage[]> {
  const cfg = getCloudConfig();
  if (cfg.enabled) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/clan_quick_chats?clan_id=eq.${encodeURIComponent(clanId)}&order=created_at.desc&limit=6`,
          {
            headers: {
              apikey: cfg.supabaseAnonKey,
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (res.ok) {
          const rows = (await res.json()) as Array<{
            id: string;
            sender_name: string;
            message: string;
            created_at: string;
          }>;
          if (rows.length > 0) {
            return rows.map((r) => ({
              id: r.id,
              sender: r.sender_name || 'Rider',
              text: r.message,
              timeLabel: 'Live',
            }));
          }
        }
      }
    } catch {
      // Offline fallback below
    }
  }
  return getClanQuickChats(clanId);
}

export async function postClanQuickChatLive(
  clanId: string,
  profile: PlayerProfile,
  text: string
): Promise<ClanChatMessage[]> {
  const cleanText = text.trim().slice(0, 120);
  const cfg = getCloudConfig();
  if (cfg.enabled && cleanText) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/clan_quick_chats`, {
          method: 'POST',
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            clan_id: clanId,
            sender_id: profile.userId,
            sender_name: profile.playerName.slice(0, 32) || 'Rider',
            message: cleanText,
          }),
        });
        if (res.ok) {
          return fetchClanQuickChatsLive(clanId, profile);
        }
      }
    } catch {
      // Fall back to local cache
    }
  }
  return postClanQuickChat(clanId, profile.playerName, cleanText);
}

export function postClanQuickChat(clanId: string, sender: string, text: string): ClanChatMessage[] {
  const list = getClanQuickChats(clanId);
  const next: ClanChatMessage[] = [
    { id: `msg-${Date.now().toString(36)}`, sender, text, timeLabel: 'Just now' },
    ...list,
  ].slice(0, 6);
  try {
    const raw = localStorage.getItem(CLAN_CHAT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ClanChatMessage[]>) : {};
    map[clanId] = next;
    localStorage.setItem(CLAN_CHAT_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
  return next;
}
