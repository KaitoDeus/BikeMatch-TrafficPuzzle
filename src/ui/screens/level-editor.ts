import type {
  BikeColor,
  BikeEntity,
  Direction,
  GarageSpawner,
  LevelData,
  ObstacleCell,
} from '../../core/types.ts';
import { createInitialState, getBikeCells, getDirectionDelta } from '../../core/engine.ts';
import {
  estimateRandomWinRate,
  solveFromState,
  validateLevelSchema,
} from '../../core/solver.ts';
import type { SoundEffects } from '../../audio/sfx.ts';
import { renderIcon } from '../icons.ts';

type EditorTool = 'bike1' | 'bike2' | 'barrier' | 'garage' | 'eraser';

const COLORS: BikeColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
const COLOR_HEX: Record<BikeColor, string> = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308',
  purple: '#a855f7',
  orange: '#f97316',
};
const DIR_ARROW: Record<Direction, string> = {
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
};

export interface LevelEditorDeps {
  sfx: SoundEffects;
  showToast: (msg: string) => void;
  setScreensInert: (inert: boolean) => void;
  onPlaytestLevel: (level: LevelData) => void;
}

export interface LevelEditorController {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
}

/**
 * Self-contained In-browser Level Editor with live schema & solver verification.
 */
export function initLevelEditor(deps: LevelEditorDeps): LevelEditorController {
  const modal = document.getElementById('level-editor-modal') as HTMLDivElement;
  let gridSize = 5;
  let levelId = 7;
  let city = 'Hoi An';
  let bgTheme: LevelData['bgTheme'] = 'hue';
  let tool: EditorTool = 'bike1';
  let activeColor: BikeColor = 'red';
  let activeDir: Direction = 'down';

  let bikes: BikeEntity[] = [];
  let obstacles: ObstacleCell[] = [];
  let garages: GarageSpawner[] = [];
  let nextBikeSeq = 1;
  let nextGarageSeq = 1;
  let lastSolverHtml = 'Click <strong>Check Level (Solver)</strong> to verify solvability & win rate.';
  let lastSolverState: 'idle' | 'pass' | 'fail' = 'idle';

  function loadStarterTemplate(): void {
    gridSize = 4;
    bikes = [
      { id: 'b1', color: 'red', x: 0, y: 1, length: 1, direction: 'down' },
      { id: 'b2', color: 'blue', x: 1, y: 1, length: 1, direction: 'down' },
      { id: 'b3', color: 'green', x: 2, y: 1, length: 1, direction: 'down' },
      { id: 'b4', color: 'red', x: 0, y: 2, length: 1, direction: 'down' },
      { id: 'b5', color: 'blue', x: 1, y: 2, length: 1, direction: 'down' },
      { id: 'b6', color: 'green', x: 2, y: 2, length: 1, direction: 'down' },
      { id: 'b7', color: 'red', x: 0, y: 3, length: 1, direction: 'down' },
      { id: 'b8', color: 'blue', x: 1, y: 3, length: 1, direction: 'down' },
      { id: 'b9', color: 'green', x: 2, y: 3, length: 1, direction: 'down' },
    ];
    obstacles = [{ x: 3, y: 0 }];
    garages = [];
    nextBikeSeq = 10;
    nextGarageSeq = 1;
    lastSolverHtml = 'Starter template loaded. Edit cells or click <strong>Check Level (Solver)</strong>.';
    lastSolverState = 'idle';
  }

  function buildLevelData(): LevelData {
    return {
      id: levelId,
      name: `Level ${levelId} · ${city}`,
      city,
      subtitle: `${city} · Custom Stage`,
      bgTheme,
      bgLabel: city,
      newMechanic: garages.length > 0 ? 'Custom Tunnel & Cargo' : 'Custom Layout',
      description: `Custom ${gridSize}×${gridSize} puzzle created in the Level Editor.`,
      cols: gridSize,
      rows: gridSize,
      dockCapacity: 7,
      obstacles: obstacles.length > 0 ? obstacles.map((o) => ({ ...o })) : undefined,
      garages: garages.length > 0 ? garages.map((g) => ({ ...g, queue: [...g.queue] })) : undefined,
      bikes: bikes.map((b) => ({ ...b })),
    };
  }

  function findOccupant(x: number, y: number): { kind: 'bike' | 'barrier' | 'garage'; id?: string } | null {
    if (obstacles.some((o) => o.x === x && o.y === y)) return { kind: 'barrier' };
    const garage = garages.find((g) => g.x === x && g.y === y);
    if (garage) return { kind: 'garage', id: garage.id };
    const bike = bikes.find((b) => getBikeCells(b).some((c) => c.x === x && c.y === y));
    if (bike) return { kind: 'bike', id: bike.id };
    return null;
  }

  function eraseAt(x: number, y: number): void {
    obstacles = obstacles.filter((o) => !(o.x === x && o.y === y));
    garages = garages.filter((g) => !(g.x === x && g.y === y));
    bikes = bikes.filter((b) => !getBikeCells(b).some((c) => c.x === x && c.y === y));
  }

  function handleCellTap(x: number, y: number): void {
    deps.sfx.playUiClick();
    if (tool === 'eraser') {
      eraseAt(x, y);
      render();
      return;
    }

    const occ = findOccupant(x, y);
    if (occ) {
      if (occ.kind === 'garage' && tool === 'garage') {
        const g = garages.find((item) => item.id === occ.id);
        if (g) {
          g.queue.push(activeColor);
          deps.showToast(`Added ${activeColor} to ${g.id} queue (${g.queue.length})`);
          render();
          return;
        }
      }
      eraseAt(x, y);
    }

    if (tool === 'barrier') {
      obstacles.push({ x, y });
    } else if (tool === 'garage') {
      const { dx, dy } = getDirectionDelta(activeDir);
      const sx = x + dx;
      const sy = y + dy;
      if (sx < 0 || sx >= gridSize || sy < 0 || sy >= gridSize) {
        deps.showToast('Garage exit must point inside the grid!');
        return;
      }
      garages.push({
        id: `g${nextGarageSeq++}`,
        x,
        y,
        direction: activeDir,
        queue: [activeColor, activeColor, activeColor],
      });
    } else {
      const length: 1 | 2 = tool === 'bike2' ? 2 : 1;
      const candidate: BikeEntity = {
        id: `b${nextBikeSeq++}`,
        color: activeColor,
        x,
        y,
        length,
        direction: activeDir,
      };
      const cells = getBikeCells(candidate);
      const outOfBounds = cells.some((c) => c.x < 0 || c.x >= gridSize || c.y < 0 || c.y >= gridSize);
      if (outOfBounds) {
        deps.showToast('Bike extends outside the grid!');
        return;
      }
      const blocked = cells.some((c) => findOccupant(c.x, c.y) !== null);
      if (blocked) {
        deps.showToast('Overlaps an existing object!');
        return;
      }
      bikes.push(candidate);
    }
    render();
  }

  function runLiveSolver(): void {
    const level = buildLevelData();
    const errors = validateLevelSchema(level);
    if (errors.length > 0) {
      lastSolverState = 'fail';
      lastSolverHtml = `<strong>Schema Errors (${errors.length}):</strong><br/>${errors
        .slice(0, 4)
        .map((e) => `• ${e}`)
        .join('<br/>')}`;
      deps.sfx.playBlocked();
      render();
      return;
    }

    const start = createInitialState(level);
    const solve = solveFromState(start, 60000);
    if (!solve.solvable) {
      lastSolverState = 'fail';
      lastSolverHtml = `<strong>UNSOLVABLE</strong> (visited ${solve.visitedStates} states). Adjust lanes or color order.`;
      deps.sfx.playBlocked();
      render();
      return;
    }

    const winRate = estimateRandomWinRate(level, 200);
    lastSolverState = 'pass';
    lastSolverHtml = `<strong>SOLVABLE!</strong> · minMoves: <strong>${solve.minMoves}</strong> · peakDock: <strong>${solve.optimalPeakDock}/7</strong> · randomWinRate: <strong>${winRate.toFixed(1)}%</strong> (${solve.visitedStates} states)`;
    deps.sfx.playMatch();
    render();
  }

  function computeColorCounts(): Map<BikeColor, number> {
    const map = new Map<BikeColor, number>();
    for (const c of COLORS) map.set(c, 0);
    for (const b of bikes) map.set(b.color, (map.get(b.color) ?? 0) + 1);
    for (const g of garages) {
      for (const c of g.queue) map.set(c, (map.get(c) ?? 0) + 1);
    }
    return map;
  }

  function render(): void {
    const counts = computeColorCounts();
    const solverCls =
      lastSolverState === 'pass' ? 'is-pass' : lastSolverState === 'fail' ? 'is-fail' : '';

    const cellsHtml: string[] = [];
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const obs = obstacles.find((o) => o.x === x && o.y === y);
        const gar = garages.find((g) => g.x === x && g.y === y);
        const bike = bikes.find((b) => getBikeCells(b).some((c) => c.x === x && c.y === y));

        if (obs) {
          cellsHtml.push(`<button class="editor-cell is-barrier" data-cell="${x},${y}" type="button">BLK</button>`);
        } else if (gar) {
          cellsHtml.push(
            `<button class="editor-cell is-garage" data-cell="${x},${y}" type="button" title="Garage (${gar.queue.length})">${DIR_ARROW[gar.direction]}<span>G:${gar.queue.length}</span></button>`
          );
        } else if (bike) {
          const isHead = bike.x === x && bike.y === y;
          const label = isHead ? `${DIR_ARROW[bike.direction]}${bike.length === 2 ? '2' : ''}` : '·';
          cellsHtml.push(
            `<button class="editor-cell" data-cell="${x},${y}" type="button" style="background:${COLOR_HEX[bike.color]}">${label}</button>`
          );
        } else {
          cellsHtml.push(`<button class="editor-cell" data-cell="${x},${y}" type="button"></button>`);
        }
      }
    }

    modal.innerHTML = `
      <header class="settings-top-bar">
        <div class="settings-title-tab"><h2>Level Editor</h2></div>
        <button id="btn-close-editor" class="btn btn-danger settings-close-btn" type="button" aria-label="Close">
          ${renderIcon('close', 20)}
        </button>
      </header>
      <div class="editor-scroll">
        <div class="editor-card">
          <div class="editor-meta-row">
            <label class="editor-field">Grid
              <select id="ed-grid-size">
                <option value="4" ${gridSize === 4 ? 'selected' : ''}>4×4</option>
                <option value="5" ${gridSize === 5 ? 'selected' : ''}>5×5</option>
                <option value="6" ${gridSize === 6 ? 'selected' : ''}>6×6</option>
              </select>
            </label>
            <label class="editor-field">Level #
              <input id="ed-level-id" type="number" min="1" max="999" value="${levelId}" />
            </label>
            <label class="editor-field">City
              <input id="ed-city" type="text" maxlength="24" value="${city}" />
            </label>
          </div>
          <div class="editor-pill-row">
            ${(['bike1', 'bike2', 'barrier', 'garage', 'eraser'] as EditorTool[])
              .map(
                (t) =>
                  `<button class="editor-tool-btn ${tool === t ? 'is-active' : ''}" data-ed-tool="${t}" type="button">${
                    t === 'bike1' ? 'Bike 1×1' : t === 'bike2' ? 'Cargo 2×1' : t === 'barrier' ? 'Barrier' : t === 'garage' ? 'Garage' : 'Eraser'
                  }</button>`
              )
              .join('')}
          </div>
          <div class="editor-pill-row">
            ${COLORS.map(
              (c) =>
                `<button class="editor-color-dot ${activeColor === c ? 'is-active' : ''}" data-ed-color="${c}" type="button" style="background:${COLOR_HEX[c]}" aria-label="${c}"></button>`
            ).join('')}
            <span style="margin-left:auto; display:flex; gap:4px;">
              ${(['down', 'up', 'left', 'right'] as Direction[])
                .map(
                  (d) =>
                    `<button class="editor-tool-btn ${activeDir === d ? 'is-active' : ''}" data-ed-dir="${d}" type="button">${DIR_ARROW[d]}</button>`
                )
                .join('')}
            </span>
          </div>
        </div>

        <div class="editor-grid" style="grid-template-columns: repeat(${gridSize}, minmax(0, 1fr));">
          ${cellsHtml.join('')}
        </div>

        <div class="editor-card">
          <div class="editor-counts-row">
            ${COLORS.map((c) => {
              const n = counts.get(c) ?? 0;
              const cls = n === 0 ? '' : n % 3 === 0 ? 'is-valid' : 'is-invalid';
              return `<span class="editor-count-pill ${cls}"><span style="width:10px;height:10px;border-radius:99px;background:${COLOR_HEX[c]}"></span>${n}</span>`;
            }).join('')}
          </div>
          <div class="editor-solver-box ${solverCls}">${lastSolverHtml}</div>
          <div class="editor-actions-row">
            <button id="ed-btn-solve" class="btn btn-primary btn-sm" type="button">Check Level (Solver)</button>
            <button id="ed-btn-play" class="btn btn-success btn-sm" type="button">Playtest Now</button>
            <button id="ed-btn-copy" class="btn btn-secondary btn-sm" type="button">Copy JSON</button>
            <button id="ed-btn-download" class="btn btn-secondary btn-sm" type="button">Download JSON</button>
            <button id="ed-btn-template" class="btn btn-secondary btn-sm" type="button">Starter 4×4</button>
            <button id="ed-btn-clear" class="btn btn-danger btn-sm" type="button">Clear Board</button>
          </div>
        </div>
      </div>
    `;

    bindRenderedEvents();
  }

  function bindRenderedEvents(): void {
    modal.querySelector('#btn-close-editor')?.addEventListener('click', () => {
      deps.sfx.playUiClick();
      close();
    });

    modal.querySelector('#ed-grid-size')?.addEventListener('change', (e) => {
      const next = Number((e.target as HTMLSelectElement).value);
      gridSize = next;
      bikes = bikes.filter((b) => getBikeCells(b).every((c) => c.x < gridSize && c.y < gridSize));
      obstacles = obstacles.filter((o) => o.x < gridSize && o.y < gridSize);
      garages = garages.filter((g) => g.x < gridSize && g.y < gridSize);
      render();
    });

    modal.querySelector('#ed-level-id')?.addEventListener('change', (e) => {
      levelId = Math.max(1, Number((e.target as HTMLInputElement).value) || 7);
    });

    modal.querySelector('#ed-city')?.addEventListener('input', (e) => {
      city = (e.target as HTMLInputElement).value || 'Custom';
    });

    modal.querySelectorAll<HTMLButtonElement>('[data-ed-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tool = btn.dataset.edTool as EditorTool;
        render();
      });
    });

    modal.querySelectorAll<HTMLButtonElement>('[data-ed-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeColor = btn.dataset.edColor as BikeColor;
        render();
      });
    });

    modal.querySelectorAll<HTMLButtonElement>('[data-ed-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeDir = btn.dataset.edDir as Direction;
        render();
      });
    });

    modal.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [x, y] = btn.dataset.cell!.split(',').map(Number);
        handleCellTap(x, y);
      });
    });

    modal.querySelector('#ed-btn-solve')?.addEventListener('click', () => runLiveSolver());

    modal.querySelector('#ed-btn-play')?.addEventListener('click', () => {
      const level = buildLevelData();
      const errors = validateLevelSchema(level);
      if (errors.length > 0) {
        deps.sfx.playBlocked();
        deps.showToast(errors[0]);
        return;
      }
      close();
      deps.onPlaytestLevel(level);
    });

    modal.querySelector('#ed-btn-copy')?.addEventListener('click', async () => {
      const json = JSON.stringify(buildLevelData(), null, 2);
      try {
        await navigator.clipboard.writeText(json);
        deps.sfx.playBooster();
        deps.showToast('Copied Level JSON to clipboard!');
      } catch {
        deps.showToast('Clipboard blocked — use Download JSON.');
      }
    });

    modal.querySelector('#ed-btn-download')?.addEventListener('click', () => {
      const json = JSON.stringify(buildLevelData(), null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `level-${levelId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      deps.sfx.playBooster();
      deps.showToast(`Downloaded level-${levelId}.json`);
    });

    modal.querySelector('#ed-btn-template')?.addEventListener('click', () => {
      loadStarterTemplate();
      render();
    });

    modal.querySelector('#ed-btn-clear')?.addEventListener('click', () => {
      bikes = [];
      obstacles = [];
      garages = [];
      lastSolverState = 'idle';
      lastSolverHtml = 'Board cleared.';
      render();
    });
  }

  function open(): void {
    if (bikes.length === 0 && obstacles.length === 0) {
      loadStarterTemplate();
    }
    modal.classList.remove('hidden');
    deps.setScreensInert(true);
    render();
  }

  function close(): void {
    modal.classList.add('hidden');
    deps.setScreensInert(false);
  }

  return {
    open,
    close,
    isOpen: () => !modal.classList.contains('hidden'),
  };
}
