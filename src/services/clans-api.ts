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
        Prefer: 'resolution=merge-duplicates',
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
