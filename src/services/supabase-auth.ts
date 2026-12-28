import type { AuthProvider, PlayerProfile } from '../state/player-profile.ts';

const SUPABASE_SESSION_KEY = 'bike_match_supabase_session_v1';

export interface CloudConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  enabled: boolean;
}

export interface StoredSupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user_id: string;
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

export function loadStoredSession(): StoredSupabaseSession | null {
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

export function saveStoredSession(session: StoredSupabaseSession): void {
  try {
    localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Ensures a valid Supabase Anonymous/Linked JWT session so RLS (auth.uid())
 * and Edge Functions (authClient.auth.getUser()) recognize the player.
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

export async function linkAccountProvider(
  profile: PlayerProfile,
  provider: Exclude<AuthProvider, 'guest'>,
  emailHint: string | undefined,
  syncFn: (p: PlayerProfile) => Promise<unknown>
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
    emailHint?.trim() ||
    `${profile.playerName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'rider'}@${provider}.local`;
  profile.updatedAt = Date.now();
  await syncFn(profile);
  return {
    ok: true,
    message: `Linked Guest account to ${label} (${profile.linkedEmail}) without losing progress!`,
  };
}

export async function captureOAuthSessionFromUrl(
  profile: PlayerProfile,
  resolveConflictFn: (local: PlayerProfile, remote: PlayerProfile) => { winner: PlayerProfile },
  syncFn: (p: PlayerProfile) => Promise<unknown>
): Promise<boolean> {
  const cfg = getCloudConfig();
  if (!cfg.enabled || typeof window === 'undefined') return false;

  const search = window.location?.search ?? '';
  const hash = (window.location?.hash ?? '').replace(/^#/, '');

  if (search.includes('identity_already_exists') || hash.includes('identity_already_exists')) {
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
          const { winner } = resolveConflictFn(profile, remote);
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
    await syncFn(profile);
    return true;
  } catch {
    return false;
  }
}
