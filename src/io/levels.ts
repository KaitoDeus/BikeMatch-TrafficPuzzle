import type { LevelData } from '../core/types.ts';

function getRemoteLevelsBaseUrl(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return (env.VITE_REMOTE_LEVELS_URL ?? '').trim().replace(/\/$/, '');
}

export async function loadManifest(): Promise<string[]> {
  const remoteBase = getRemoteLevelsBaseUrl();
  if (remoteBase) {
    try {
      const res = await fetch(`${remoteBase}/manifest.json`, { cache: 'no-cache' });
      if (res.ok) {
        const data = (await res.json()) as { levels: string[] };
        if (Array.isArray(data.levels) && data.levels.length > 0) {
          return data.levels;
        }
      }
    } catch {
      // Fallback to bundled local levels
    }
  }

  const res = await fetch('./levels/manifest.json');
  if (!res.ok) {
    throw new Error(`Failed to load manifest.json (${res.status})`);
  }
  const data = (await res.json()) as { levels: string[] };
  return data.levels;
}

export async function loadLevel(file: string): Promise<LevelData> {
  const remoteBase = getRemoteLevelsBaseUrl();
  if (remoteBase) {
    try {
      const res = await fetch(`${remoteBase}/${file}`, { cache: 'no-cache' });
      if (res.ok) {
        return (await res.json()) as LevelData;
      }
    } catch {
      // Fallback to local level file
    }
  }

  const res = await fetch(`./levels/${file}`);
  if (!res.ok) {
    throw new Error(`Failed to load level ${file} (${res.status})`);
  }
  return (await res.json()) as LevelData;
}
