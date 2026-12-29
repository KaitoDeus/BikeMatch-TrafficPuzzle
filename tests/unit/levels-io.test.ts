import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('io/levels remote loader circuit breaker & cache', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_REMOTE_LEVELS_URL', 'https://example.supabase.co/storage/v1/object/public/levels');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('falls back to local ./levels on remote HTTP 400 and skips remote afterwards', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('https://example.supabase.co')) {
        return new Response('bucket missing', { status: 400 });
      }
      if (url === './levels/manifest.json') {
        return new Response(JSON.stringify({ levels: ['level-1.json'] }), { status: 200 });
      }
      if (url === './levels/level-1.json') {
        return new Response(
          JSON.stringify({ id: 1, name: 'L1', cols: 4, rows: 4, dockCapacity: 7, bikes: [] }),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { loadManifest, loadLevel } = await import('../../src/io/levels.ts');

    const manifest = await loadManifest();
    expect(manifest).toEqual(['level-1.json']);
    // Remote failed once and tripped circuit breaker
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const levelFirst = await loadLevel('level-1.json');
    expect(levelFirst.id).toBe(1);
    // Remote must NOT be retried after circuit breaker opened
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenLastCalledWith('./levels/level-1.json');

    // Second call must hit in-memory cache (zero extra fetches)
    const levelCached = await loadLevel('level-1.json');
    expect(levelCached).toBe(levelFirst);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('loads from remote when remote returns 200 OK', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://example.supabase.co/storage/v1/object/public/levels/manifest.json') {
        return new Response(JSON.stringify({ levels: ['remote-1.json'] }), { status: 200 });
      }
      if (url === 'https://example.supabase.co/storage/v1/object/public/levels/remote-1.json') {
        return new Response(
          JSON.stringify({ id: 99, name: 'Remote', cols: 4, rows: 4, dockCapacity: 7, bikes: [] }),
          { status: 200 }
        );
      }
      return new Response('unexpected url: ' + url, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { loadManifest, loadLevel } = await import('../../src/io/levels.ts');
    expect(await loadManifest()).toEqual(['remote-1.json']);
    expect((await loadLevel('remote-1.json')).id).toBe(99);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
