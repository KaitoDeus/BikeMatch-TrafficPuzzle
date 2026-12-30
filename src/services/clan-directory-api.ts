import { TEAMS_CATALOG, type PlayerProfile, type TeamSpec } from '../state/player-profile.ts';
import { syncProfileToCloud } from './cloud-save.ts';
import { ensureSupabaseSession, getCloudConfig } from './supabase-auth.ts';

const CUSTOM_CLANS_KEY = 'bike_match_custom_clans_v1';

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
