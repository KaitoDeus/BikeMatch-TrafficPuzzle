import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = new Set([
  'https://bikematch-trafficpuzzle.vercel.app',
  'https://kaitodeus.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const allowOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://bikematch-trafficpuzzle.vercel.app';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    Vary: 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-ops-cron-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

interface ProbeTarget {
  service_name: string;
  target_url: string;
}

interface ProbeResult {
  service_name: string;
  target_url: string;
  status_code: number | null;
  latency_ms: number;
  ok: boolean;
  error_message: string | null;
}

const TIMEOUT_MS = 8000;

async function runProbe(target: ProbeTarget): Promise<ProbeResult> {
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(target.target_url, {
      method: 'GET',
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': 'BikeMatch-HealthCheck/2.0' },
    });
    const latency_ms = Date.now() - started;
    const ok = res.status >= 200 && res.status < 400;
    return {
      service_name: target.service_name,
      target_url: target.target_url,
      status_code: res.status,
      latency_ms,
      ok,
      error_message: ok ? null : `HTTP ${res.status}`,
    };
  } catch (err) {
    console.error('Probe failure', target.service_name, err instanceof Error ? err.message : err);
    return {
      service_name: target.service_name,
      target_url: target.target_url,
      status_code: null,
      latency_ms: Date.now() - started,
      ok: false,
      error_message: 'Network error',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function sendAlertsIfConfigured(failures: ProbeResult[]): Promise<void> {
  if (failures.length === 0) return;
  const summary =
    `[Bike Match 24/7 Alert] ${failures.length} service(s) degraded:\n` +
    failures.map((f) => `- ${f.service_name}: ${f.error_message ?? f.status_code} (${f.latency_ms}ms)`).join('\n');

  const discordUrl = Deno.env.get('DISCORD_WEBHOOK_URL')?.trim();
  if (discordUrl) {
    try {
      await fetch(discordUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: summary }),
      });
    } catch {
      console.error('Discord webhook failed');
    }
  }

  const tgToken = Deno.env.get('TELEGRAM_BOT_TOKEN')?.trim();
  const tgChat = Deno.env.get('TELEGRAM_CHAT_ID')?.trim();
  if (tgToken && tgChat) {
    try {
      await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChat, text: summary }),
      });
    } catch {
      console.error('Telegram alert failed');
    }
  }
}

async function audit(
  admin: ReturnType<typeof createClient>,
  actorId: string | null,
  actorRole: string,
  outcome: 'allowed' | 'denied' | 'error',
  metadata: Record<string, unknown>,
): Promise<void> {
  try {
    await admin.from('ops_audit_logs').insert({
      actor_id: actorId,
      actor_role: actorRole,
      action: 'health_probe',
      target: 'live_services',
      outcome,
      metadata,
    });
  } catch {
    console.error('Audit log insert failed');
  }
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers });
  }
  if (req.method !== 'POST') {
    return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405, headers });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return Response.json({ ok: false, error: 'Service misconfigured' }, { status: 500, headers });
  }

  const admin = createClient(supabaseUrl, serviceKey);

  // Dual-mode auth: (A) constant-time cron secret header OR (B) non-anonymous operator/owner JWT
  let actorId: string | null = null;
  let actorRole: string | null = null;

  const cronSecret = Deno.env.get('OPS_CRON_SECRET')?.trim() ?? '';
  const providedCron = req.headers.get('x-ops-cron-secret')?.trim() ?? '';
  if (cronSecret.length >= 24 && providedCron.length > 0 && timingSafeEqual(providedCron, cronSecret)) {
    actorRole = 'cron';
  } else {
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      await audit(admin, null, 'anonymous', 'denied', { reason: 'missing_credentials' });
      return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers });
    }
    const authClient = createClient(supabaseUrl, anonKey || serviceKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await authClient.auth.getUser();
    if (authErr || !userData?.user) {
      await audit(admin, null, 'invalid_jwt', 'denied', { reason: 'invalid_token' });
      return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers });
    }
    if (userData.user.is_anonymous) {
      await audit(admin, userData.user.id, 'anonymous_user', 'denied', { reason: 'anonymous_forbidden' });
      return Response.json({ ok: false, error: 'Forbidden' }, { status: 403, headers });
    }

    const { data: roleRow } = await admin
      .from('ops_user_roles')
      .select('role')
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (!roleRow || !['operator', 'owner'].includes(roleRow.role)) {
      await audit(admin, userData.user.id, roleRow?.role ?? 'none', 'denied', { reason: 'insufficient_role' });
      return Response.json({ ok: false, error: 'Forbidden: operator or owner role required' }, { status: 403, headers });
    }
    actorId = userData.user.id;
    actorRole = roleRow.role;
  }

  // Unconditional 30s rate-limit guard so triggers cannot flood health logs or webhooks
  const { data: recent } = await admin
    .from('service_health_logs')
    .select('checked_at')
    .order('checked_at', { ascending: false })
    .limit(1);
  if (recent && recent[0]?.checked_at) {
    const ageMs = Date.now() - new Date(recent[0].checked_at).getTime();
    if (ageMs < 30_000) {
      return Response.json(
        { ok: true, skipped: true, reason: 'Checked less than 30s ago' },
        { status: 200, headers },
      );
    }
  }

  // Strict server-controlled target allowlist (prevents SSRF)
  const targets: ProbeTarget[] = [
    { service_name: 'vercel_web', target_url: 'https://bikematch-trafficpuzzle.vercel.app/' },
    { service_name: 'github_pages', target_url: 'https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/' },
    { service_name: 'levels_bucket', target_url: `${supabaseUrl}/storage/v1/object/public/levels/manifest.json` },
    { service_name: 'supabase_api', target_url: `${supabaseUrl}/rest/v1/` },
  ];

  const results = await Promise.all(targets.map(runProbe));
  for (const r of results) {
    if (r.service_name === 'supabase_api' && r.status_code !== null && r.status_code < 500) {
      r.ok = true;
      r.error_message = null;
    }
  }

  const { error: insertErr } = await admin.from('service_health_logs').insert(results);
  if (insertErr) {
    console.error('Failed to insert health logs:', insertErr.message);
  }

  const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
  await admin.from('service_health_logs').delete().lt('checked_at', cutoff);

  const failures = results.filter((r) => !r.ok);
  await sendAlertsIfConfigured(failures);
  await audit(admin, actorId, actorRole, 'allowed', {
    total: results.length,
    failed: failures.map((f) => f.service_name),
  });

  return Response.json(
    {
      ok: failures.length === 0,
      checked_at: new Date().toISOString(),
      results,
    },
    { status: 200, headers },
  );
});
