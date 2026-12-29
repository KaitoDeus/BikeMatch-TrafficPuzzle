import { describe, expect, it } from 'vitest';
import { generateDailyChallengeLevel, getUtcDateKey } from '../../src/core/daily-challenge.ts';
import { solveLevel, validateLevelSchema } from '../../src/core/solver.ts';

describe('Daily Challenge UTC generator', () => {
  it('produces identical puzzles for the same UTC date key', () => {
    const a = generateDailyChallengeLevel('2026-12-29');
    const b = generateDailyChallengeLevel('2026-12-29');
    expect(a).toEqual(b);
    expect(getUtcDateKey(new Date('2026-12-29T23:59:59Z'))).toBe('2026-12-29');
  });

  it('generates schema-valid, solvable levels across 10 consecutive dates', () => {
    const baseMs = Date.UTC(2026, 11, 25);
    for (let d = 0; d < 10; d++) {
      const key = getUtcDateKey(new Date(baseMs + d * 86_400_000));
      const level = generateDailyChallengeLevel(key);
      expect(validateLevelSchema(level), `schema errors for ${key}`).toEqual([]);
      const res = solveLevel(level, 80_000);
      expect(res.solvable, `Daily Challenge ${key} should be solvable`).toBe(true);
    }
  });
});
