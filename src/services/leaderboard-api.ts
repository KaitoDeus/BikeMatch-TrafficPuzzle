import type { PlayerProfile } from '../state/player-profile.ts';
import { syncProfileToCloud } from './cloud-save.ts';
import { ensureSupabaseSession, getCloudConfig } from './supabase-auth.ts';

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  firstTryWins: number;
  totalWins: number;
  clanId: string | null;
  isMe: boolean;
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
