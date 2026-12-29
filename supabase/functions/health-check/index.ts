import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

interface ProbeTarget {
  service_name: string;
  target_url: string;
  expectJsonKey?: string;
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
      headers: { 'User-Agent': 'BikeMatch-HealthCheck/1.0' },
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
    return {
      service_name: target.service_name,
      target_url: target.target_url,
      status_code: null,
      latency_ms: Date.now() - started,
      ok: false,
      error_message: err instanceof Error ? err.message.slice(0, 180) : 'Network error',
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
      // Non-fatal alert error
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
      // Non-fatal alert error
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Missing Supabase env' }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey);

  // Unconditional 30s rate-limit guard so public triggers/crons cannot flood health logs
  const { data: recent } = await admin
    .from('service_health_logs')
    .select('checked_at')
    .order('checked_at', { ascending: false })
    .limit(1);
  if (recent && recent[0]?.checked_at) {
    const ageMs = Date.now() - new Date(recent[0].checked_at).getTime();
    if (ageMs < 30_000) {
      return new Response(
        JSON.stringify({ ok: true, skipped: true, reason: 'Checked < 30s ago' }),
        { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }
  }

  const targets: ProbeTarget[] = [
    { service_name: 'vercel_web', target_url: 'https://bikematch-trafficpuzzle.vercel.app/' },
    { service_name: 'github_pages', target_url: 'https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/' },
    { service_name: 'levels_bucket', target_url: `${supabaseUrl}/storage/v1/object/public/levels/manifest.json` },
    { service_name: 'supabase_api', target_url: `${supabaseUrl}/rest/v1/` },
  ];

  const results = await Promise.all(targets.map(runProbe));
  // supabase_api returns 401/404 without apikey header, so treat any reachable HTTP response (<500) as alive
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

  // Keep table lean: retain most recent 7 days of checks
  const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
  await admin.from('service_health_logs').delete().lt('checked_at', cutoff);

  const failures = results.filter((r) => !r.ok);
  await sendAlertsIfConfigured(failures);

  return new Response(
    JSON.stringify({
      ok: failures.length === 0,
      checked_at: new Date().toISOString(),
      results,
    }),
    {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    }
  );
});
