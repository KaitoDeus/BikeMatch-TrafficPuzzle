import type { LevelData } from '../core/types.ts';

export async function loadManifest(): Promise<string[]> {
  const res = await fetch('./levels/manifest.json');
  if (!res.ok) {
    throw new Error(`Failed to load manifest.json (${res.status})`);
  }
  const data = (await res.json()) as { levels: string[] };
  return data.levels;
}

export async function loadLevel(file: string): Promise<LevelData> {
  const res = await fetch(`./levels/${file}`);
  if (!res.ok) {
    throw new Error(`Failed to load level ${file} (${res.status})`);
  }
  return (await res.json()) as LevelData;
}
