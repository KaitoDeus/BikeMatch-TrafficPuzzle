import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = new Set([
  'https://bikematch-trafficpuzzle.vercel.app',
  'https://kaitodeus.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5180',
  'http://127.0.0.1:5180',
]);

const VALID_COLORS = new Set(['red', 'blue', 'green', 'yellow', 'purple', 'orange']);
const VALID_DIRS = new Set(['up', 'down', 'left', 'right']);
const VALID_KEY_COLORS = new Set(['gold', 'cyan', 'ruby']);
const LEVEL_FILE_RE = /^level-([1-9]\d{0,2})\.json$/;
const MAX_JSON_BYTES = 65_536;

interface LevelBikeInput {
  id: string;
  color: string;
  x: number;
  y: number;
  direction: string;
  length?: number;
  keyColor?: string;
  hasKey?: boolean;
  hiddenColor?: boolean;
}

interface LevelGarageInput {
  id: string;
  x: number;
  y: number;
  direction: string;
  queue: string[];
  lockColor?: string;
  lockedByKey?: boolean;
}

interface LevelSignalInput {
  id: string;
  x: number;
  y: number;
  period: number;
  phaseOffset?: number;
}

interface LevelPayload {
  id: number;
  name?: string;
  city?: string;
  subtitle?: string;
  bgTheme?: string;
  cols: number;
  rows: number;
  dockCapacity: number;
  obstacles?: Array<{ x: number; y: number }>;
  signals?: LevelSignalInput[];
  garages?: LevelGarageInput[];
  bikes: LevelBikeInput[];
}

function corsHeaders(req: Request): Record<string, string> {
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

function validateServerLevel(level: LevelPayload): string[] {
  const errs: string[] = [];
  if (!Number.isInteger(level.id) || level.id < 1 || level.id > 999) {
    errs.push('id must be an integer between 1 and 999');
  }
  if (!Number.isInteger(level.cols) || level.cols < 3 || level.cols > 10) {
    errs.push('cols must be between 3 and 10');
  }
  if (!Number.isInteger(level.rows) || level.rows < 3 || level.rows > 10) {
    errs.push('rows must be between 3 and 10');
  }
  if (!Number.isInteger(level.dockCapacity) || level.dockCapacity < 3 || level.dockCapacity > 10) {
    errs.push('dockCapacity must be between 3 and 10');
  }
  if (!Array.isArray(level.bikes) || level.bikes.length < 1 || level.bikes.length > 100) {
    errs.push('bikes must contain 1 to 100 entries');
    return errs;
  }

  const used = new Set<string>();
  const claim = (x: number, y: number, label: string) => {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= level.cols || y < 0 || y >= level.rows) {
      errs.push(`${label} out of bounds (${x},${y})`);
      return;
    }
    const k = `${x},${y}`;
    if (used.has(k)) errs.push(`overlap at (${x},${y}) for ${label}`);
    used.add(k);
  };

  for (const obs of level.obstacles ?? []) claim(obs.x, obs.y, 'obstacle');
  for (const sig of level.signals ?? []) {
    if (!Number.isInteger(sig.period) || sig.period < 1) errs.push(`signal ${sig.id} invalid period`);
    claim(sig.x, sig.y, `signal:${sig.id}`);
  }

  const counts = new Map<string, number>();
  const addColor = (c: string) => {
    if (!VALID_COLORS.has(c)) errs.push(`invalid color ${c}`);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  };

  const keys = new Set<string>();
  const locks = new Set<string>();

  const dirDelta = (d: string): { dx: number; dy: number } =>
    d === 'up' ? { dx: 0, dy: -1 } : d === 'down' ? { dx: 0, dy: 1 } : d === 'left' ? { dx: -1, dy: 0 } : { dx: 1, dy: 0 };

  for (const g of level.garages ?? []) {
    if (!VALID_DIRS.has(g.direction)) errs.push(`garage ${g.id} invalid direction`);
    claim(g.x, g.y, `garage:${g.id}`);
    if (VALID_DIRS.has(g.direction)) {
      const { dx, dy } = dirDelta(g.direction);
      const sx = g.x + dx;
      const sy = g.y + dy;
      if (sx < 0 || sx >= level.cols || sy < 0 || sy >= level.rows) {
        errs.push(`garage ${g.id} exit (${sx},${sy}) out of bounds`);
      }
    }
    const lc = g.lockedByKey ? (g.lockColor ?? 'gold') : undefined;
    if (lc) {
      if (!VALID_KEY_COLORS.has(lc)) errs.push(`garage ${g.id} invalid lockColor`);
      else locks.add(lc);
    }
    for (const c of g.queue ?? []) addColor(c);
  }

  const ids = new Set<string>();
  for (const b of level.bikes) {
    if (!b.id || ids.has(b.id)) errs.push(`duplicate or empty bike id`);
    ids.add(b.id);
    if (!VALID_DIRS.has(b.direction)) errs.push(`bike ${b.id} invalid direction`);
    addColor(b.color);
    if (b.hiddenColor !== undefined && typeof b.hiddenColor !== 'boolean') {
      errs.push(`bike ${b.id} hiddenColor must be boolean`);
    }
    const kc = b.hasKey || b.keyColor ? (b.keyColor ?? 'gold') : undefined;
    if (kc) {
      if (!VALID_KEY_COLORS.has(kc)) errs.push(`bike ${b.id} invalid keyColor`);
      else keys.add(kc);
    }
    const isHorizontal = b.direction === 'left' || b.direction === 'right';
    const len = b.length === 2 ? 2 : 1;
    for (let i = 0; i < len; i++) {
      claim(
        isHorizontal ? b.x + i : b.x,
        isHorizontal ? b.y : b.y + i,
        i === 0 ? `bike:${b.id}` : `bike:${b.id}:tail`,
      );
    }
  }

  const totalBikes = [...counts.values()].reduce((s, n) => s + n, 0);
  if (totalBikes < 3) errs.push('level must have at least 3 total bikes (board + garages)');

  for (const l of locks) {
    if (!keys.has(l)) errs.push(`missing key for ${l} lock`);
  }
  for (const [c, n] of counts.entries()) {
    if (n % 3 !== 0) errs.push(`color ${c} count ${n} not divisible by 3`);
  }
  return errs;
}

async function audit(
  admin: ReturnType<typeof createClient>,
  actorId: string | null,
  actorRole: string,
  target: string,
  outcome: 'allowed' | 'denied' | 'error',
  metadata: Record<string, unknown>,
): Promise<void> {
  try {
    await admin.from('ops_audit_logs').insert({
      actor_id: actorId,
      actor_role: actorRole,
      action: 'level_publish',
      target,
      outcome,
      metadata,
    });
  } catch {
    console.error('Failed to write level_publish audit log');
  }
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') {
    return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405, headers });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !serviceKey) {
      return Response.json({ ok: false, error: 'Service misconfigured' }, { status: 500, headers });
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      await audit(admin, null, 'anonymous', 'unknown', 'denied', { reason: 'missing_credentials' });
      return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers });
    }

    const authClient = createClient(supabaseUrl, anonKey || serviceKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await authClient.auth.getUser();
    if (authErr || !userData?.user) {
      await audit(admin, null, 'invalid_jwt', 'unknown', 'denied', { reason: 'invalid_token' });
      return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers });
    }
    if (userData.user.is_anonymous) {
      await audit(admin, userData.user.id, 'anonymous_user', 'unknown', 'denied', { reason: 'anonymous_forbidden' });
      return Response.json({ ok: false, error: 'Forbidden' }, { status: 403, headers });
    }

    const { data: roleRow } = await admin
      .from('ops_user_roles')
      .select('role')
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (!roleRow || !['operator', 'owner'].includes(roleRow.role)) {
      await audit(admin, userData.user.id, roleRow?.role ?? 'none', 'unknown', 'denied', { reason: 'insufficient_role' });
      return Response.json({ ok: false, error: 'Forbidden: operator or owner role required' }, { status: 403, headers });
    }

    const body = (await req.json()) as {
      levelFile?: string;
      level?: LevelPayload;
      minMoves?: number;
    };
    const levelFile = String(body.levelFile ?? '').trim();
    const match = LEVEL_FILE_RE.exec(levelFile);
    if (!match || !body.level || typeof body.level !== 'object') {
      return Response.json({ ok: false, error: 'Invalid levelFile or level payload' }, { status: 400, headers });
    }
    if (Number(match[1]) !== body.level.id) {
      return Response.json({ ok: false, error: 'levelFile number must match level.id' }, { status: 400, headers });
    }

    const serialized = JSON.stringify(body.level, null, 2);
    if (serialized.length > MAX_JSON_BYTES) {
      return Response.json({ ok: false, error: 'Level JSON exceeds 64 KB limit' }, { status: 413, headers });
    }

    const validationErrors = validateServerLevel(body.level);
    if (validationErrors.length > 0) {
      await audit(admin, userData.user.id, roleRow.role, levelFile, 'error', { errors: validationErrors.slice(0, 5) });
      return Response.json({ ok: false, error: 'Schema validation failed', details: validationErrors }, { status: 422, headers });
    }

    const minMoves = Math.max(
      1,
      Math.floor(
        Number.isFinite(body.minMoves)
          ? Number(body.minMoves)
          : body.level.bikes.length + (body.level.garages ?? []).reduce((s, g) => s + (g.queue?.length ?? 0), 0),
      ),
    );

    const bucket = admin.storage.from('levels');
    const { error: uploadErr } = await bucket.upload(levelFile, serialized, {
      contentType: 'application/json',
      upsert: true,
    });
    if (uploadErr) {
      console.error('publish-level upload error:', uploadErr.message);
      await audit(admin, userData.user.id, roleRow.role, levelFile, 'error', { stage: 'upload' });
      return Response.json({ ok: false, error: 'Failed to store level JSON' }, { status: 500, headers });
    }

    // Update manifest.json inside bucket (sorted numerically)
    let manifestLevels: string[] = [];
    const { data: existingManifest } = await bucket.download('manifest.json');
    if (existingManifest) {
      try {
        const parsed = JSON.parse(await existingManifest.text()) as { levels?: string[] };
        if (Array.isArray(parsed.levels)) manifestLevels = parsed.levels.filter((f) => LEVEL_FILE_RE.test(f));
      } catch {
        manifestLevels = [];
      }
    }
    if (!manifestLevels.includes(levelFile)) manifestLevels.push(levelFile);
    manifestLevels.sort((a, b) => Number(a.match(/\d+/)?.[0] ?? 0) - Number(b.match(/\d+/)?.[0] ?? 0));
    await bucket.upload('manifest.json', JSON.stringify({ levels: manifestLevels }, null, 2), {
      contentType: 'application/json',
      upsert: true,
    });

    await admin.from('remote_levels').upsert({
      level_file: levelFile,
      title: String(body.level.name ?? body.level.city ?? `Level ${body.level.id}`).slice(0, 80),
      min_moves: minMoves,
      storage_path: levelFile,
      is_active: true,
      sort_order: body.level.id,
    });

    await audit(admin, userData.user.id, roleRow.role, levelFile, 'allowed', {
      cols: body.level.cols,
      rows: body.level.rows,
      minMoves,
      totalRemoteLevels: manifestLevels.length,
    });

    return Response.json(
      {
        ok: true,
        levelFile,
        manifestCount: manifestLevels.length,
        minMoves,
      },
      { status: 200, headers },
    );
  } catch (err) {
    console.error('publish-level error:', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, error: 'Internal server error' }, { status: 500, headers });
  }
});
