import {
  TEAMS_CATALOG,
  type AuthProvider,
  type PlayerProfile,
  type TeamSpec,
} from '../state/player-profile.ts';

const CLOUD_SNAPSHOT_KEY = 'bike_match_cloud_save_mirror_v1';
const SUPABASE_SESSION_KEY = 'bike_match_supabase_session_v1';
const CUSTOM_CLANS_KEY = 'bike_match_custom_clans_v1';
const CLAN_REQUESTS_KEY = 'bike_match_clan_heart_requests_v1';
const CLAN_CHAT_KEY = 'bike_match_clan_quick_chat_v1';

interface StoredSupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user_id: string;
}

function loadStoredSession(): StoredSupabaseSession | null {
  try {
    const raw = localStorage.getItem(SUPABASE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSupabaseSession>;
    if (
      typeof parsed.access_token === 'string' &&
      typeof parsed.refresh_token === 'string' &&
      typeof parsed.expires_at === 'number' &&
      typeof parsed.user_id === 'string'
    ) {
      return parsed as StoredSupabaseSession;
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredSupabaseSession): void {
  try {
    localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Ensures a valid Supabase Anonymous/Linked JWT session so RLS (auth.uid())
 * and Edge Functions (supabase.auth.getUser()) recognize the player.
 */
export async function ensureSupabaseSession(profile?: PlayerProfile): Promise<string | null> {
  const cfg = getCloudConfig();
  if (!cfg.enabled) return null;

  const existing = loadStoredSession();
  const now = Date.now();
  if (existing && existing.expires_at > now + 60_000) {
    if (profile && profile.userId !== existing.user_id) {
      profile.userId = existing.user_id;
    }
    return existing.access_token;
  }

  if (existing?.refresh_token) {
    try {
      const refreshRes = await fetch(
        `${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
        {
          method: 'POST',
          headers: {
            apikey: cfg.supabaseAnonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh_token: existing.refresh_token }),
        }
      );
      if (refreshRes.ok) {
        const data = (await refreshRes.json()) as {
          access_token: string;
          refresh_token: string;
          expires_in: number;
          user?: { id: string };
        };
        const userId = data.user?.id ?? existing.user_id;
        saveStoredSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          expires_at: now + (data.expires_in ?? 3600) * 1000,
          user_id: userId,
        });
        if (profile) profile.userId = userId;
        return data.access_token;
      }
    } catch {
      // Fall through to fresh anonymous signup
    }
  }

  try {
    const signupRes = await fetch(`${cfg.supabaseUrl}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        data: { player_name: profile?.playerName ?? 'Player One' },
      }),
    });
    if (!signupRes.ok) return null;
    const data = (await signupRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id: string };
    };
    if (!data.access_token || !data.user?.id) return null;
    saveStoredSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token ?? '',
      expires_at: now + (data.expires_in ?? 3600) * 1000,
      user_id: data.user.id,
    });
    if (profile) profile.userId = data.user.id;
    return data.access_token;
  } catch {
    return null;
  }
}

export interface CloudConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  enabled: boolean;
}

export function getCloudConfig(): CloudConfig {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const supabaseUrl = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/$/, '');
  const supabaseAnonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  return {
    supabaseUrl,
    supabaseAnonKey,
    enabled: Boolean(supabaseUrl && supabaseAnonKey),
  };
}

export interface SyncResult {
  status: 'synced_cloud' | 'synced_local' | 'conflict_resolved_cloud' | 'offline';
  syncedAt: number;
  message: string;
}

/**
 * Conflict resolution rule from future_development_plan.md:
 * Prefer whichever snapshot has more cleared levels; break ties by newer updatedAt.
 */
export function resolveProfileConflict(
  local: PlayerProfile,
  remote: PlayerProfile
): { winner: PlayerProfile; source: 'local' | 'remote' } {
  if (remote.clearedFiles.length > local.clearedFiles.length) {
    return { winner: remote, source: 'remote' };
  }
  if (remote.clearedFiles.length === local.clearedFiles.length && remote.updatedAt > local.updatedAt) {
    return { winner: remote, source: 'remote' };
  }
  return { winner: local, source: 'local' };
}

export async function syncProfileToCloud(profile: PlayerProfile): Promise<SyncResult> {
  const now = Date.now();
  profile.updatedAt = now;
  const cfg = getCloudConfig();

  if (cfg.enabled) {
    try {
      const token = await ensureSupabaseSession(profile);
      if (token) {
        const headers = {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        };

        // 1. Upsert player_profiles first (player_saves.user_id references player_profiles.id)
        const profileRes = await fetch(`${cfg.supabaseUrl}/rest/v1/player_profiles`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: profile.userId,
            player_name: profile.playerName,
            avatar_id: profile.avatarUrl ?? 'guest',
            auth_provider: profile.authProvider,
            coins: profile.coins,
            hearts: profile.hearts,
            max_hearts: profile.maxHearts,
            next_heart_at: profile.nextHeartAt ? new Date(profile.nextHeartAt).toISOString() : null,
            score: profile.score,
            streak: profile.streak,
            best_streak: profile.bestStreak,
            total_wins: profile.totalWins,
            first_try_wins: profile.firstTryWins,
            equipped_scooter: profile.equippedScooter,
            home_backdrop: profile.homeBackdrop,
            no_ads_owned: profile.noAdsOwned,
            tour_pass_owned: profile.tourPassOwned,
            tutorial_completed: profile.tutorialCompleted,
            updated_at: new Date(now).toISOString(),
          }),
        });

        // 2. Upsert player_saves snapshot
        if (profileRes.ok) {
          const saveRes = await fetch(`${cfg.supabaseUrl}/rest/v1/player_saves`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              user_id: profile.userId,
              schema_version: 1,
              cleared_files: profile.clearedFiles,
              failed_files: profile.failedFiles,
              boosters: profile.boosters,
              claimed_streak_tiers: profile.claimedStreakTiers,
              seen_tips: profile.seenTips,
              snapshot: profile,
              updated_at: new Date(now).toISOString(),
            }),
          });
          if (saveRes.ok) {
            profile.lastSyncedAt = now;
            return { status: 'synced_cloud', syncedAt: now, message: 'Synced to Supabase Cloud' };
          }
        }
      }
    } catch {
      // Fall through to local cloud-mirror fallback when network/CORS is offline
    }
  }

  try {
    const existingRaw = localStorage.getItem(CLOUD_SNAPSHOT_KEY);
    if (existingRaw) {
      const remote = JSON.parse(existingRaw) as PlayerProfile;
      if (remote.userId === profile.userId) {
        const { winner, source } = resolveProfileConflict(profile, remote);
        if (source === 'remote') {
          Object.assign(profile, winner);
          profile.lastSyncedAt = now;
          return {
            status: 'conflict_resolved_cloud',
            syncedAt: now,
            message: 'Restored newer Cloud Save',
          };
        }
      }
    }
    profile.lastSyncedAt = now;
    localStorage.setItem(CLOUD_SNAPSHOT_KEY, JSON.stringify(profile));
    return {
      status: 'synced_local',
      syncedAt: now,
      message: cfg.enabled ? 'Offline · Saved locally' : 'Local-First Cloud Mirror synced',
    };
  } catch {
    return { status: 'offline', syncedAt: now, message: 'Local save only' };
  }
}

export async function linkAccountProvider(
  profile: PlayerProfile,
  provider: Exclude<AuthProvider, 'guest'>,
  emailHint?: string
): Promise<{ ok: boolean; message: string }> {
  const cfg = getCloudConfig();
  const label = 'Google';

  if (cfg.enabled && typeof window !== 'undefined' && window.location?.origin) {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const token = await ensureSupabaseSession(profile);
    if (token) {
      try {
        const res = await fetch(
          `${cfg.supabaseUrl}/auth/v1/user/identities/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirectTo)}&skip_http_redirect=true`,
          {
            method: 'GET',
            headers: {
              apikey: cfg.supabaseAnonKey,
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (res.ok) {
          const data = (await res.json()) as { url?: string };
          if (data.url) {
            window.location.assign(data.url);
            return { ok: true, message: `Redirecting to ${label} sign-in…` };
          }
        }
      } catch {
        // Fallback to standard OAuth authorize below
      }
    }
    const url = `${cfg.supabaseUrl}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirectTo)}`;
    window.location.assign(url);
    return { ok: true, message: `Redirecting to ${label} sign-in…` };
  }

  profile.authProvider = provider;
  profile.linkedEmail =
    emailHint?.trim() || `${profile.playerName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'rider'}@${provider}.local`;
  profile.updatedAt = Date.now();
  await syncProfileToCloud(profile);
  return {
    ok: true,
    message: `Linked Guest account to ${label} (${profile.linkedEmail}) without losing progress!`,
  };
}

export async function captureOAuthSessionFromUrl(profile: PlayerProfile): Promise<boolean> {
  const cfg = getCloudConfig();
  if (!cfg.enabled || typeof window === 'undefined') return false;

  const search = window.location?.search ?? '';
  const hash = (window.location?.hash ?? '').replace(/^#/, '');

  // If this Google account is already linked to an existing Supabase user,
  // automatically sign in with that Google account instead of failing with identity_already_exists.
  if (
    search.includes('identity_already_exists') ||
    hash.includes('identity_already_exists')
  ) {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState(null, '', window.location.pathname);
    window.location.assign(
      `${cfg.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(cleanUrl)}`
    );
    return false;
  }

  if (!hash.includes('access_token=')) return false;

  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token') ?? '';
  const expiresIn = Number(params.get('expires_in') ?? '3600');
  if (!accessToken) return false;

  try {
    const userRes = await fetch(`${cfg.supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!userRes.ok) return false;
    const user = (await userRes.json()) as {
      id: string;
      email?: string;
      app_metadata?: { provider?: string; providers?: string[] };
      user_metadata?: {
        full_name?: string;
        name?: string;
        preferred_username?: string;
        avatar_url?: string;
        picture?: string;
      };
    };
    saveStoredSession({
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: Date.now() + expiresIn * 1000,
      user_id: user.id,
    });

    // Pull existing cloud save for this Google user if one exists
    try {
      const saveRes = await fetch(
        `${cfg.supabaseUrl}/rest/v1/player_saves?user_id=eq.${user.id}&select=snapshot`,
        {
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      if (saveRes.ok) {
        const rows = (await saveRes.json()) as Array<{ snapshot?: PlayerProfile }>;
        const remote = rows[0]?.snapshot;
        if (remote && typeof remote === 'object') {
          const { winner } = resolveProfileConflict(profile, remote);
          Object.assign(profile, winner);
        }
      }
    } catch {
      // Keep local progress if cloud fetch fails
    }

    profile.userId = user.id;
    const providers = user.app_metadata?.providers ?? [];
    if (providers.includes('google') || user.app_metadata?.provider === 'google') {
      profile.authProvider = 'google';
    }
    if (user.email) {
      profile.linkedEmail = user.email;
    }
    const meta = user.user_metadata ?? {};
    const oauthName = (
      meta.full_name ||
      meta.name ||
      meta.preferred_username ||
      (user.email ? user.email.split('@')[0] : '')
    ).trim();
    if (oauthName) {
      profile.playerName = oauthName.slice(0, 18);
    }
    const oauthAvatar = (meta.avatar_url || meta.picture || '').trim();
    if (oauthAvatar) {
      profile.avatarUrl = oauthAvatar;
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    await syncProfileToCloud(profile);
    return true;
  } catch {
    return false;
  }
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  firstTryWins: number;
  totalWins: number;
  clanId: string | null;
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

export async function verifyLevelWinWithServer(
  payload: {
    levelFile: string;
    levelIndex: number;
    moves: number;
    durationSec: number;
    firstTry: boolean;
  },
  profile?: PlayerProfile
): Promise<{ verified: boolean; source: 'server' | 'local' }> {
  const cfg = getCloudConfig();
  if (!cfg.enabled) {
    return { verified: payload.moves > 0, source: 'local' };
  }
  try {
    const token = await ensureSupabaseSession(profile);
    const res = await fetch(`${cfg.supabaseUrl}/functions/v1/verify-win`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${token ?? cfg.supabaseAnonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return { verified: true, source: 'server' };
    }
  } catch {
    // Graceful offline-first fallback
  }
  return { verified: payload.moves > 0, source: 'local' };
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
