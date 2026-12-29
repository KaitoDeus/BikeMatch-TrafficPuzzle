import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { estimateRandomWinRate, solveLevel, validateLevelSchema } from '../src/core/solver.ts';
import type { LevelData } from '../src/core/types.ts';

const levelsDir = resolve('public/levels');
const manifest = JSON.parse(readFileSync(resolve(levelsDir, 'manifest.json'), 'utf8')) as {
  levels: string[];
};

const levels = manifest.levels.map((file) => {
  const data = JSON.parse(readFileSync(resolve(levelsDir, file), 'utf8')) as LevelData;
  const schemaErrors = validateLevelSchema(data);
  const res = solveLevel(data);
  const randomWinRate = res.solvable ? Number(estimateRandomWinRate(data, 400).toFixed(1)) : 0;
  return {
    file,
    id: data.id,
    city: data.city ?? `Stage ${data.id}`,
    bgTheme: data.bgTheme ?? 'hanoi',
    grid: `${data.cols}x${data.rows}`,
    mechanic: data.newMechanic ?? 'Core Match-3',
    solvable: res.solvable && schemaErrors.length === 0,
    minMoves: res.minMoves ?? 0,
    peakDock: res.optimalPeakDock ?? 0,
    dockCapacity: data.dockCapacity,
    randomWinRate,
    states: res.visitedStates,
    schemaErrors: schemaErrors.length,
  };
});

const payload = {
  generatedAt: new Date().toISOString(),
  totalLevels: levels.length,
  solvableCount: levels.filter((l) => l.solvable).length,
  levels,
};

const outPath = resolve('public/dashboard-metrics.json');
writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log(`Exported ${payload.solvableCount}/${payload.totalLevels} levels -> ${outPath}`);
