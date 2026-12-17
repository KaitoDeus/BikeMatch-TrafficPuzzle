// Supabase Edge Function: verify-win
// Validates level completion against Solver min_moves before awarding coins & score.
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

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const body = (await req.json()) as VerifyWinPayload;
    if (!body.levelFile || typeof body.moves !== 'number' || body.moves <= 0) {
      return jsonResponse({ error: 'Invalid win payload' }, 400);
    }

    const { data: levelMeta } = await supabase
      .from('remote_levels')
      .select('min_moves')
      .eq('level_file', body.levelFile)
      .maybeSingle();

    const minMoves = levelMeta?.min_moves ?? 3;
    if (body.moves < minMoves) {
      return jsonResponse(
        { error: `Invalid move count (${body.moves} < minMoves ${minMoves})` },
        422
      );
    }

    const baseCoins = 80 + Math.max(0, body.levelIndex) * 25;
    const scoreGain = 2 + Math.max(0, body.levelIndex);

    await supabase.from('level_completions').insert({
      user_id: userData.user.id,
      level_file: body.levelFile,
      moves: body.moves,
      duration_sec: Math.max(1, Math.floor(body.durationSec ?? 10)),
      move_trace_hash: body.moveTraceHash ?? null,
      first_try: Boolean(body.firstTry),
      coins_awarded: baseCoins,
    });

    await supabase.from('transactions').insert({
      user_id: userData.user.id,
      kind: 'level_win',
      coin_delta: baseCoins,
      metadata: { levelFile: body.levelFile, moves: body.moves },
    });

    return jsonResponse({
      verified: true,
      coinsAwarded: baseCoins,
      scoreGain,
    });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
