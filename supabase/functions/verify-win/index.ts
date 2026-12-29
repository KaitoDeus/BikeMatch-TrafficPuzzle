// Supabase Edge Function: verify-win
// Validates level completion against Solver min_moves, duration sanity, and replay hashes
// using separate auth (anon + user JWT) and admin (service-role) Supabase clients.
// Deploy with: supabase functions deploy verify-win

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface VerifyWinPayload {
  levelFile: string;
  levelIndex: number;
  moves: number;
  durationSec: number;
  moveTraceHash?: string;
  firstTry?: boolean;
}

const ALLOWED_ORIGINS = new Set([
  'https://bikematch-trafficpuzzle.vercel.app',
  'https://kaitodeus.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin)
      ? origin
      : 'https://bikematch-trafficpuzzle.vercel.app',
    Vary: 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

const HEX_HASH_RE = /^[a-f0-9]{16,128}$/i;

function jsonResponse(body: unknown, status = 200, req?: Request): Response {
  const headers = req
    ? corsHeadersFor(req)
    : { 'Access-Control-Allow-Origin': 'https://bikematch-trafficpuzzle.vercel.app' };
  return Response.json(body, { status, headers });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeadersFor(req) });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    // 1. Auth client: strictly scoped to the caller's JWT for identity verification
    const authClient = createClient(supabaseUrl, anonKey || serviceRoleKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await authClient.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const body = (await req.json()) as VerifyWinPayload;
    if (
      !body.levelFile ||
      typeof body.moves !== 'number' ||
      !Number.isFinite(body.moves) ||
      body.moves <= 0
    ) {
      return jsonResponse({ error: 'Invalid win payload' }, 400);
    }

    const moves = Math.floor(body.moves);
    const minDurationSec = Math.max(2, Math.floor(moves * 0.35));
    const durationSec = Math.floor(Number(body.durationSec ?? 0));
    if (!Number.isFinite(durationSec) || durationSec < minDurationSec) {
      return jsonResponse(
        { error: `Invalid completion duration (${durationSec}s < ${minDurationSec}s)` },
        422
      );
    }

    let traceHash: string | null = null;
    if (body.moveTraceHash !== undefined && body.moveTraceHash !== null && body.moveTraceHash !== '') {
      if (typeof body.moveTraceHash !== 'string' || !HEX_HASH_RE.test(body.moveTraceHash)) {
        return jsonResponse({ error: 'Malformed moveTraceHash' }, 400);
      }
      traceHash = body.moveTraceHash.toLowerCase();
    }

    // 2. Admin client: pure service-role client (no user Authorization header override!)
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: levelMeta } = await adminClient
      .from('remote_levels')
      .select('min_moves')
      .eq('level_file', body.levelFile)
      .maybeSingle();

    const minMoves = levelMeta?.min_moves ?? 3;
    if (moves < minMoves) {
      return jsonResponse(
        { error: `Invalid move count (${moves} < minMoves ${minMoves})` },
        422
      );
    }

    // Reject duplicate move trace replay by the same user
    if (traceHash) {
      const { data: existing } = await adminClient
        .from('level_completions')
        .select('id')
        .eq('user_id', userData.user.id)
        .eq('move_trace_hash', traceHash)
        .maybeSingle();
      if (existing) {
        return jsonResponse({ error: 'Duplicate completion trace' }, 409);
      }
    }

    const baseCoins = 80 + Math.max(0, Math.floor(body.levelIndex ?? 0)) * 25;
    const scoreGain = 2 + Math.max(0, Math.floor(body.levelIndex ?? 0));

    const { error: compErr } = await adminClient.from('level_completions').insert({
      user_id: userData.user.id,
      level_file: body.levelFile,
      moves,
      duration_sec: durationSec,
      move_trace_hash: traceHash,
      first_try: Boolean(body.firstTry),
      coins_awarded: baseCoins,
    });
    if (compErr) {
      return jsonResponse({ error: 'Failed to persist completion' }, 500);
    }

    const { error: txErr } = await adminClient.from('transactions').insert({
      user_id: userData.user.id,
      kind: 'level_win',
      coin_delta: baseCoins,
      metadata: { levelFile: body.levelFile, moves },
    });
    if (txErr) {
      return jsonResponse({ error: 'Failed to persist transaction' }, 500);
    }

    return jsonResponse({
      verified: true,
      coinsAwarded: baseCoins,
      scoreGain,
    });
  } catch (err) {
    console.error('verify-win error:', err instanceof Error ? err.message : err);
    return jsonResponse({ error: 'Internal server error' }, 500, req);
  }
});
