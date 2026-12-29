import type { LevelData } from '../core/types.ts';

const REMOTE_TIMEOUT_MS = 2500;
let remoteLevelsUnavailable = false;
const levelCache = new Map<string, LevelData>();

function getRemoteLevelsBaseUrl(): string {
  const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const fromImportMeta = metaEnv?.VITE_REMOTE_LEVELS_URL;
  const fromProcess =
    typeof process !== 'undefined' ? process.env?.VITE_REMOTE_LEVELS_URL : undefined;
  return (fromImportMeta ?? fromProcess ?? '').trim().replace(/\/$/, '');
}

async function fetchRemoteWithTimeout(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REMOTE_TIMEOUT_MS);
  try {
    return await fetch(url, { cache: 'no-cache', signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function loadManifest(): Promise<string[]> {
  const remoteBase = getRemoteLevelsBaseUrl();
  if (remoteBase && !remoteLevelsUnavailable) {
    try {
      const res = await fetchRemoteWithTimeout(`${remoteBase}/manifest.json`);
      if (res.ok) {
        const data = (await res.json()) as { levels: string[] };
        if (Array.isArray(data.levels) && data.levels.length > 0) {
          return data.levels;
        }
      }
      remoteLevelsUnavailable = true;
    } catch {
      remoteLevelsUnavailable = true;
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
  const cached = levelCache.get(file);
  if (cached) return cached;

  const remoteBase = getRemoteLevelsBaseUrl();
  if (remoteBase && !remoteLevelsUnavailable) {
    try {
      const res = await fetchRemoteWithTimeout(`${remoteBase}/${file}`);
      if (res.ok) {
        const data = (await res.json()) as LevelData;
        levelCache.set(file, data);
        return data;
      }
      remoteLevelsUnavailable = true;
    } catch {
      remoteLevelsUnavailable = true;
    }
  }

  const res = await fetch(`./levels/${file}`);
  if (!res.ok) {
    throw new Error(`Failed to load level ${file} (${res.status})`);
  }
  const data = (await res.json()) as LevelData;
  levelCache.set(file, data);
  return data;
}
