export type OpsRole = 'viewer' | 'operator' | 'owner';

export interface OpsSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user_id: string;
  email: string;
  is_anonymous: boolean;
}

const OPS_SESSION_KEY = 'bike_match_ops_session_v1';
const DEFAULT_SUPABASE_URL = 'https://llzkusczctwnraxnjiej.supabase.co';

export function getOpsSupabaseEnv(): { url: string; anonKey: string; enabled: boolean } {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  const url = (env.VITE_SUPABASE_URL ?? DEFAULT_SUPABASE_URL).trim().replace(/\/$/, '');
  const anonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  return { url, anonKey, enabled: Boolean(url && anonKey) };
}

export function loadOpsSession(): OpsSession | null {
  try {
    const raw = sessionStorage.getItem(OPS_SESSION_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<OpsSession>;
    if (
      typeof p.access_token === 'string' &&
      typeof p.refresh_token === 'string' &&
      typeof p.expires_at === 'number' &&
      typeof p.user_id === 'string' &&
      typeof p.email === 'string'
    ) {
      return {
        access_token: p.access_token,
        refresh_token: p.refresh_token,
        expires_at: p.expires_at,
        user_id: p.user_id,
        email: p.email,
        is_anonymous: Boolean(p.is_anonymous),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveOpsSession(s: OpsSession): void {
  try {
    sessionStorage.setItem(OPS_SESSION_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearOpsSession(): void {
  try {
    sessionStorage.removeItem(OPS_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function signInOpsWithPassword(
  email: string,
  password: string,
): Promise<{ ok: true; session: OpsSession } | { ok: false; error: string }> {
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled) return { ok: false, error: 'Supabase configuration is missing.' };
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) return { ok: false, error: 'Email and password are required.' };

  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, password }),
    });
    if (!res.ok) {
      // Generic message prevents account enumeration (ASVS 5.0 / OWASP A07)
      return { ok: false, error: 'Invalid credentials or account not authorized.' };
    }
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: string; email?: string; is_anonymous?: boolean };
    };
    if (!data.access_token || !data.user?.id) {
      return { ok: false, error: 'Sign-in did not return a valid session.' };
    }
    const session: OpsSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token ?? '',
      expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
      user_id: data.user.id,
      email: data.user.email ?? cleanEmail,
      is_anonymous: Boolean(data.user.is_anonymous),
    };
    saveOpsSession(session);
    return { ok: true, session };
  } catch {
    return { ok: false, error: 'Unable to reach authentication service.' };
  }
}

export function startOpsGoogleSignIn(): void {
  const { url, enabled } = getOpsSupabaseEnv();
  if (!enabled) return;
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  window.location.assign(
    `${url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`,
  );
}

export async function captureOpsOAuthHash(): Promise<OpsSession | null> {
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled || !window.location.hash.includes('access_token=')) return null;

  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token') ?? '';
  const expiresIn = Number(params.get('expires_in') ?? '3600');
  // Scrub tokens from address bar immediately
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (!accessToken) return null;

  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { id?: string; email?: string; is_anonymous?: boolean };
    if (!user.id) return null;
    const session: OpsSession = {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: Date.now() + (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000,
      user_id: user.id,
      email: user.email ?? '',
      is_anonymous: Boolean(user.is_anonymous),
    };
    saveOpsSession(session);
    return session;
  } catch {
    return null;
  }
}

export async function getValidOpsSession(): Promise<OpsSession | null> {
  const current = loadOpsSession();
  if (!current) return null;
  if (current.expires_at > Date.now() + 60_000) return current;
  if (!current.refresh_token) {
    clearOpsSession();
    return null;
  }

  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled) {
    clearOpsSession();
    return null;
  }
  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: current.refresh_token }),
    });
    if (!res.ok) {
      clearOpsSession();
      return null;
    }
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: string; email?: string; is_anonymous?: boolean };
    };
    if (!data.access_token) {
      clearOpsSession();
      return null;
    }
    const next: OpsSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token ?? current.refresh_token,
      expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
      user_id: data.user?.id ?? current.user_id,
      email: data.user?.email ?? current.email,
      is_anonymous: Boolean(data.user?.is_anonymous ?? current.is_anonymous),
    };
    saveOpsSession(next);
    return next;
  } catch {
    return null;
  }
}

export async function fetchMyOpsRole(accessToken: string): Promise<OpsRole | null> {
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (!enabled) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/get_my_ops_role`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    if (!res.ok) return null;
    const role = (await res.json()) as unknown;
    if (role === 'viewer' || role === 'operator' || role === 'owner') return role;
    return null;
  } catch {
    return null;
  }
}

export async function signOutOps(): Promise<void> {
  const session = loadOpsSession();
  const { url, anonKey, enabled } = getOpsSupabaseEnv();
  if (session && enabled) {
    try {
      await fetch(`${url}/auth/v1/logout`, {
        method: 'POST',
        headers: { apikey: anonKey, Authorization: `Bearer ${session.access_token}` },
      });
    } catch {
      // Clear local session regardless
    }
  }
  clearOpsSession();
}
