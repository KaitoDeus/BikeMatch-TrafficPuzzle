import type { PlayerProfile } from '../state/player-profile.ts';
import { ensureSupabaseSession, getCloudConfig } from './supabase-auth.ts';

const CLAN_REQUESTS_KEY = 'bike_match_clan_heart_requests_v1';

export interface HeartRequestItem {
  id: string;
  clanId: string;
  requesterName: string;
  heartsReceived: number;
  heartsNeeded: number;
  isMe: boolean;
  donatedByMe: boolean;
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
