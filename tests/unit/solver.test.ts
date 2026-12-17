import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { LevelData } from '../../src/core/types.ts';
import { createInitialState } from '../../src/core/engine.ts';
import {
  serializeCanonicalState,
  solveLevel,
  validateLevelSchema,
} from '../../src/core/solver.ts';

const levelsDir = resolve(__dirname, '../../public/levels');

describe('Core Solver & Level Manifest (src/core/solver.ts)', () => {
  const manifest = JSON.parse(readFileSync(resolve(levelsDir, 'manifest.json'), 'utf8')) as {
    levels: string[];
  };

  it('manifest defines at least 6 levels and every level passes schema + SOLVABLE check', () => {
    expect(manifest.levels.length).toBeGreaterThanOrEqual(6);

    for (const file of manifest.levels) {
      const level = JSON.parse(readFileSync(resolve(levelsDir, file), 'utf8')) as LevelData;
      const errors = validateLevelSchema(level);
      expect(errors).toEqual([]);

      const result = solveLevel(level);
      expect(result.solvable).toBe(true);
      expect(result.minMoves).toBeGreaterThan(0);
      expect(result.winningMoveIds.length).toBe(result.minMoves);
    }
  });

  it('serializeCanonicalState produces identical hashes for equivalent dock permutations', () => {
    const level = JSON.parse(readFileSync(resolve(levelsDir, 'level-1.json'), 'utf8')) as LevelData;
    const s1 = createInitialState(level, 1);
    const s2 = createInitialState(level, 1);
    s1.dock = ['red', 'blue'];
    s2.dock = ['blue', 'red'];
    expect(serializeCanonicalState(s1)).toBe(serializeCanonicalState(s2));
  });
});
