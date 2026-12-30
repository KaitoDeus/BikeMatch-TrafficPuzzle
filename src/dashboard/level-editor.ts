import { getBikeCells } from '../core/engine.ts';
import {
  estimateRandomWinRate,
  solveLevel,
  validateLevelSchema,
  type SolveResult,
} from '../core/solver.ts';
import type {
  BikeColor,
  Direction,
  KeyColor,
  LevelData,
  VietnamThemeId,
} from '../core/types.ts';
import { escapeHtml } from '../ui/escape-html.ts';
import { t, type Lang } from './i18n.ts';
import { icon } from './icons.ts';

type EditorTool = 'bike' | 'cargo' | 'obstacle' | 'garage' | 'signal' | 'erase';

const COLORS: BikeColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
const DIRS: Direction[] = ['up', 'down', 'left', 'right'];
const THEMES: VietnamThemeId[] = [
  'quynhon', 'catba', 'condao', 'phongnha', 'hanoi', 'danang', 'hue',
  'nhatrang', 'hcmc', 'phuquoc', 'hoian', 'sapa', 'halong', 'cantho', 'dalat', 'ninhbinh',
];
const DIR_GLYPH: Record<Direction, string> = { up: '↑', down: '↓', left: '←', right: '→' };

export interface LevelEditorSolveSummary {
  errors: string[];
  solve: SolveResult | null;
  randomWinRate: number | null;
}

export interface LevelEditorState {
  level: LevelData;
  tool: EditorTool;
  color: BikeColor;
  direction: Direction;
  keyOption: '' | KeyColor;
  mysteryTarp: boolean;
  signalPeriod: number;
  selectedGarageIdx: number;
  jsonError: string | null;
  result: LevelEditorSolveSummary | null;
  publishing: boolean;
}

export function createSampleLevel26(): LevelData {
  return {
    id: 26,
    name: 'Level 26 · Quy Nhon',
    city: 'Quy Nhon',
    subtitle: 'Eo Gio Coastal Pass',
    bgTheme: 'quynhon',
    bgLabel: 'Eo Gio Cliffs',
    newMechanic: 'Custom Level',
    description: 'Clear the coastal lanes and match 3 bikes of each color.',
    cols: 5,
    rows: 5,
    dockCapacity: 7,
    obstacles: [{ x: 0, y: 0 }, { x: 4, y: 0 }],
    signals: [],
    garages: [],
    bikes: [
      { id: 'b1', color: 'red', x: 1, y: 1, length: 1, direction: 'down' },
      { id: 'b2', color: 'blue', x: 2, y: 1, length: 1, direction: 'down' },
      { id: 'b3', color: 'yellow', x: 3, y: 1, length: 1, direction: 'down' },
      { id: 'b4', color: 'red', x: 1, y: 2, length: 1, direction: 'down' },
      { id: 'b5', color: 'blue', x: 2, y: 2, length: 1, direction: 'down' },
      { id: 'b6', color: 'yellow', x: 3, y: 2, length: 1, direction: 'down' },
      { id: 'b7', color: 'red', x: 1, y: 3, length: 1, direction: 'down' },
      { id: 'b8', color: 'blue', x: 2, y: 3, length: 1, direction: 'down' },
      { id: 'b9', color: 'yellow', x: 3, y: 3, length: 1, direction: 'down' },
    ],
  };
}

export function createEditorState(): LevelEditorState {
  return {
    level: createSampleLevel26(),
    tool: 'bike',
    color: 'red',
    direction: 'down',
    keyOption: '',
    mysteryTarp: false,
    signalPeriod: 2,
    selectedGarageIdx: 0,
    jsonError: null,
    result: null,
    publishing: false,
  };
}

function nextId(prefix: string, items: Array<{ id: string }>): string {
  const used = new Set(items.map((x) => x.id));
  let i = 1;
  while (used.has(`${prefix}${i}`)) i += 1;
  return `${prefix}${i}`;
}

function clearCell(level: LevelData, x: number, y: number): void {
  level.obstacles = (level.obstacles ?? []).filter((o) => o.x !== x || o.y !== y);
  level.signals = (level.signals ?? []).filter((s) => s.x !== x || s.y !== y);
  level.garages = (level.garages ?? []).filter((g) => g.x !== x || g.y !== y);
  level.bikes = level.bikes.filter((b) => !getBikeCells(b).some((c) => c.x === x && c.y === y));
}

function applyGridClick(ed: LevelEditorState, x: number, y: number): void {
  const { level, tool } = ed;
  ed.result = null;
  ed.jsonError = null;
  if (tool === 'erase') {
    clearCell(level, x, y);
    return;
  }
  if (tool === 'obstacle') {
    clearCell(level, x, y);
    level.obstacles = [...(level.obstacles ?? []), { x, y }];
    return;
  }
  if (tool === 'signal') {
    clearCell(level, x, y);
    const signals = level.signals ?? [];
    level.signals = [...signals, { id: nextId('s', signals), x, y, period: Math.max(1, ed.signalPeriod) }];
    return;
  }
  if (tool === 'garage') {
    clearCell(level, x, y);
    const garages = level.garages ?? [];
    level.garages = [
      ...garages,
      {
        id: nextId('g', garages),
        x,
        y,
        direction: ed.direction,
        queue: [ed.color],
        ...(ed.keyOption ? { lockedByKey: true, lockColor: ed.keyOption } : {}),
      },
    ];
    ed.selectedGarageIdx = level.garages.length - 1;
    return;
  }
  // Bike (1x1) or Cargo (2x1)
  const isCargo = tool === 'cargo';
  const isHoriz = ed.direction === 'left' || ed.direction === 'right';
  const placeX = isCargo && isHoriz && x >= level.cols - 1 ? Math.max(0, level.cols - 2) : x;
  const placeY = isCargo && !isHoriz && y >= level.rows - 1 ? Math.max(0, level.rows - 2) : y;
  clearCell(level, placeX, placeY);
  if (isCargo) clearCell(level, isHoriz ? placeX + 1 : placeX, isHoriz ? placeY : placeY + 1);
  level.bikes.push({
    id: nextId('b', level.bikes),
    color: ed.color,
    x: placeX,
    y: placeY,
    length: isCargo ? 2 : 1,
    direction: ed.direction,
    ...(ed.keyOption ? { hasKey: true, keyColor: ed.keyOption } : {}),
    ...(ed.mysteryTarp ? { hiddenColor: true } : {}),
  });
}

function getColorCounts(level: LevelData): Map<BikeColor, number> {
  const counts = new Map<BikeColor, number>();
  for (const b of level.bikes) counts.set(b.color, (counts.get(b.color) ?? 0) + 1);
  for (const g of level.garages ?? []) {
    for (const c of g.queue) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return counts;
}

function renderResultBand(ed: LevelEditorState, lang: Lang): string {
  if (ed.jsonError) {
    return `<div class="ed-result-band is-err"><strong>${escapeHtml(t(lang, 'editorJsonInvalid'))}</strong><span class="mono">${escapeHtml(ed.jsonError)}</span></div>`;
  }
  if (!ed.result) {
    return `<div class="ed-result-band"><span>${escapeHtml(t(lang, 'editorStatusIdle'))}</span></div>`;
  }
  if (ed.result.errors.length > 0) {
    return `
      <div class="ed-result-band is-err">
        <strong>${escapeHtml(t(lang, 'editorStatusInvalid'))} (${ed.result.errors.length})</strong>
        <ul class="ed-result-errors">
          ${ed.result.errors.slice(0, 6).map((err) => `<li>${escapeHtml(err)}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  const s = ed.result.solve;
  const ok = Boolean(s?.solvable);
  return `
    <div class="ed-result-band ${ok ? 'is-ok' : 'is-err'}" id="editor-solve-result">
      <strong class="mono">${escapeHtml(t(lang, ok ? 'editorSolvable' : 'editorUnsolvable'))}</strong>
      <div class="ed-result-metrics mono">
        <span>${escapeHtml(t(lang, 'editorMinMoves'))}: ${s?.minMoves ?? '—'}</span>
        <span>${escapeHtml(t(lang, 'editorPeakDock'))}: ${s?.optimalPeakDock ?? '—'}/${ed.level.dockCapacity}</span>
        <span>${escapeHtml(t(lang, 'editorWinRate'))}: ${ed.result.randomWinRate !== null ? `${ed.result.randomWinRate.toFixed(1)}%` : '—'}</span>
        <span>${escapeHtml(t(lang, 'editorStates'))}: ${s?.visitedStates ?? 0}</span>
      </div>
    </div>
  `;
}

export function renderLevelEditor(
  container: HTMLElement,
  ed: LevelEditorState,
  lang: Lang,
  canPublish: boolean,
): void {
  const { level } = ed;
  const colsClass = `ed-grid-cols-${Math.min(8, Math.max(3, level.cols))}`;

  const cellMap = new Map<string, string>();
  for (const o of level.obstacles ?? []) {
    cellMap.set(`${o.x},${o.y}`, 'obs');
  }
  const sigMap = new Map<string, number>();
  for (const s of level.signals ?? []) {
    sigMap.set(`${s.x},${s.y}`, s.period);
  }
  const garMap = new Map<string, { idx: number; dir: Direction; qLen: number; lock?: KeyColor }>();
  (level.garages ?? []).forEach((g, idx) => {
    garMap.set(`${g.x},${g.y}`, {
      idx,
      dir: g.direction,
      qLen: g.queue.length,
      lock: g.lockedByKey ? (g.lockColor ?? 'gold') : undefined,
    });
  });
  const bikeMap = new Map<string, { color: BikeColor; dir: Direction; tail: boolean; key?: KeyColor; tarp?: boolean }>();
  for (const b of level.bikes) {
    getBikeCells(b).forEach((c, idx) => {
      bikeMap.set(`${c.x},${c.y}`, {
        color: b.color,
        dir: b.direction,
        tail: idx > 0,
        key: b.hasKey || b.keyColor ? (b.keyColor ?? 'gold') : undefined,
        tarp: b.hiddenColor,
      });
    });
  }

  const cellsHtml: string[] = [];
  for (let y = 0; y < level.rows; y += 1) {
    for (let x = 0; x < level.cols; x += 1) {
      const k = `${x},${y}`;
      const bk = bikeMap.get(k);
      const gr = garMap.get(k);
      const sg = sigMap.get(k);
      const obs = cellMap.get(k) === 'obs';
      let cls = 'ed-cell';
      let inner = `<span class="ed-cell-coord">${x},${y}</span>`;
      if (obs) {
        cls += ' ed-cell-obs';
        inner = '<span class="ed-cell-badge">BLK</span>';
      } else if (sg !== undefined) {
        cls += ' ed-cell-signal';
        inner = `<span class="ed-cell-badge">S:${sg}</span>`;
      } else if (gr) {
        cls += ' ed-cell-garage';
        inner = `<span class="ed-cell-dir">${DIR_GLYPH[gr.dir]}</span><span class="ed-cell-badge">G${gr.idx + 1}:${gr.qLen}${gr.lock ? ` ${gr.lock[0].toUpperCase()}` : ''}</span>`;
      } else if (bk) {
        cls += ` ed-c-${bk.color}${bk.tail ? ' ed-cell-cargo-tail' : ''}`;
        const tag = `${bk.key ? `K:${bk.key[0].toUpperCase()}` : ''}${bk.tarp ? '?' : ''}`;
        inner = `<span class="ed-cell-dir">${bk.tail ? '▪' : DIR_GLYPH[bk.dir]}</span>${tag ? `<span class="ed-cell-badge">${tag}</span>` : ''}`;
      }
      cellsHtml.push(
        `<button type="button" class="${cls}" data-ed-x="${x}" data-ed-y="${y}" aria-label="Cell ${x},${y}">${inner}</button>`,
      );
    }
  }

  const colorLabel = (c: BikeColor): string => t(lang, `color${c[0].toUpperCase()}${c.slice(1)}`);
  const counts = getColorCounts(level);
  const tallyHtml = [...counts.entries()]
    .map(([c, n]) => `<span class="ed-tally-item${n % 3 !== 0 ? ' is-bad' : ''}"><span class="ed-dot ed-c-${c}"></span>${escapeHtml(colorLabel(c))}:${n}</span>`)
    .join('');

  const activeGarage = (level.garages ?? [])[ed.selectedGarageIdx] ?? (level.garages ?? [])[0];
  const garageQueueHtml = activeGarage
    ? `
      <div class="ed-queue-strip">
        <span class="ed-palette-label">${escapeHtml(t(lang, 'editorQueueLabel'))} (${escapeHtml(activeGarage.id)}):</span>
        ${activeGarage.queue
          .map((c, qi) => `<button type="button" class="ed-queue-chip ed-c-${c}" data-ed-q-rm="${qi}">${escapeHtml(colorLabel(c))} ×</button>`)
          .join('')}
        <button type="button" class="btn-inline" id="btn-ed-q-add">+ ${escapeHtml(colorLabel(ed.color))}</button>
      </div>
    `
    : '';

  const tools: Array<{ id: EditorTool; label: string }> = [
    { id: 'bike', label: t(lang, 'editorToolBike') },
    { id: 'cargo', label: t(lang, 'editorToolCargo') },
    { id: 'obstacle', label: t(lang, 'editorToolObstacle') },
    { id: 'garage', label: t(lang, 'editorToolGarage') },
    { id: 'signal', label: t(lang, 'editorToolSignal') },
    { id: 'erase', label: t(lang, 'editorToolErase') },
  ];

  const solvedOk = Boolean(ed.result && ed.result.errors.length === 0 && ed.result.solve?.solvable);
  const jsonText = ed.jsonError ? '' : JSON.stringify(level, null, 2);

  container.innerHTML = `
    <div class="editor-meta-grid">
      <label class="ed-field"><span>${escapeHtml(t(lang, 'editorMetaLevelId'))}</span><input id="ed-id" type="number" min="1" max="999" value="${level.id}" class="mono" /></label>
      <label class="ed-field ed-field-wide"><span>${escapeHtml(t(lang, 'editorMetaName'))}</span><input id="ed-name" type="text" value="${escapeHtml(level.name)}" maxlength="80" /></label>
      <label class="ed-field"><span>${escapeHtml(t(lang, 'editorMetaCity'))}</span><input id="ed-city" type="text" value="${escapeHtml(level.city ?? '')}" maxlength="40" /></label>
      <label class="ed-field"><span>${escapeHtml(t(lang, 'editorMetaTheme'))}</span><select id="ed-theme">${THEMES.map((th) => `<option value="${th}"${level.bgTheme === th ? ' selected' : ''}>${th}</option>`).join('')}</select></label>
      <label class="ed-field"><span>${escapeHtml(t(lang, 'editorMetaCols'))}</span><select id="ed-cols">${[4, 5, 6].map((n) => `<option value="${n}"${level.cols === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="ed-field"><span>${escapeHtml(t(lang, 'editorMetaRows'))}</span><select id="ed-rows">${[4, 5, 6, 7].map((n) => `<option value="${n}"${level.rows === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>

    <div class="editor-workspace">
      <div class="ed-canvas-col">
        <div class="ed-palette-row" role="group" aria-label="Editor tools">
          ${tools.map((tl) => `<button type="button" class="chip${ed.tool === tl.id ? ' is-active' : ''}" data-ed-tool="${tl.id}" aria-pressed="${ed.tool === tl.id}">${escapeHtml(tl.label)}</button>`).join('')}
        </div>
        <div class="ed-palette-row">
          <span class="ed-palette-label">${escapeHtml(t(lang, 'editorColorLabel'))}:</span>
          ${COLORS.map((c) => `<button type="button" class="ed-swatch${ed.color === c ? ' is-active' : ''}" data-ed-color="${c}"><span class="ed-dot ed-c-${c}"></span>${escapeHtml(colorLabel(c))}</button>`).join('')}
        </div>
        <div class="ed-palette-row">
          <span class="ed-palette-label">${escapeHtml(t(lang, 'editorDirLabel'))}:</span>
          ${DIRS.map((d) => `<button type="button" class="ed-swatch${ed.direction === d ? ' is-active' : ''}" data-ed-dir="${d}">${DIR_GLYPH[d]} ${escapeHtml(t(lang, `editorDir${d[0].toUpperCase()}${d.slice(1)}`))}</button>`).join('')}
          <select id="ed-key-opt" aria-label="${escapeHtml(t(lang, 'editorKeyLabel'))}">
            <option value=""${ed.keyOption === '' ? ' selected' : ''}>${escapeHtml(t(lang, 'editorKeyNone'))}</option>
            <option value="gold"${ed.keyOption === 'gold' ? ' selected' : ''}>gold</option>
            <option value="cyan"${ed.keyOption === 'cyan' ? ' selected' : ''}>cyan</option>
            <option value="ruby"${ed.keyOption === 'ruby' ? ' selected' : ''}>ruby</option>
          </select>
          <label class="ed-check-label"><input type="checkbox" id="ed-tarp"${ed.mysteryTarp ? ' checked' : ''} />${escapeHtml(t(lang, 'editorTarpLabel'))}</label>
          ${ed.tool === 'signal' ? `<label class="ed-check-label"><span>${escapeHtml(t(lang, 'editorPeriodLabel'))}</span><input type="number" id="ed-sig-period" min="1" max="8" value="${ed.signalPeriod}" class="mono" /></label>` : ''}
        </div>
        <div class="ed-board-frame">
          <div class="ed-grid ${colsClass}" role="grid" aria-label="${escapeHtml(t(lang, 'editorGridAria'))}">
            ${cellsHtml.join('')}
          </div>
        </div>
        ${garageQueueHtml}
        <div class="ed-tally-bar">
          <span class="ed-palette-label">${escapeHtml(t(lang, 'editorColorTally'))}:</span>
          <div class="ed-tally-chips">${tallyHtml || '<span class="meta-text mono">—</span>'}</div>
        </div>
      </div>

      <div class="ed-side-col">
        <div class="ed-actions-row">
          <button type="button" class="btn btn-primary" id="btn-ed-validate">${icon('checkCircle')}<span>${escapeHtml(t(lang, 'editorValidateBtn'))}</span></button>
          <button type="button" class="btn btn-quiet" id="btn-ed-download">${icon('download')}<span>${escapeHtml(t(lang, 'editorDownloadBtn'))}</span></button>
          ${canPublish ? `<button type="button" class="btn btn-quiet" id="btn-ed-publish"${!solvedOk || ed.publishing ? ' disabled' : ''}>${icon('upload')}<span>${escapeHtml(t(lang, ed.publishing ? 'editorPublishing' : 'editorPublishBtn'))}</span></button>` : ''}
        </div>
        <div class="ed-actions-row">
          <button type="button" class="btn-inline" id="btn-ed-sample">${escapeHtml(t(lang, 'editorLoadSample'))}</button>
          <button type="button" class="btn-inline" id="btn-ed-clear">${escapeHtml(t(lang, 'editorClearGrid'))}</button>
          <label class="ed-check-label"><span>${escapeHtml(t(lang, 'editorMetaDock'))}</span><input id="ed-dock" type="number" min="3" max="10" value="${level.dockCapacity}" class="mono" /></label>
        </div>
        ${renderResultBand(ed, lang)}
        <label class="ed-field">
          <span>${escapeHtml(t(lang, 'editorJsonLabel'))}</span>
          <textarea id="ed-json-area" class="ed-json-area" spellcheck="false">${escapeHtml(jsonText)}</textarea>
        </label>
      </div>
    </div>
  `;
}

export function bindLevelEditorEvents(opts: {
  container: HTMLElement;
  ed: LevelEditorState;
  lang: Lang;
  canPublish: boolean;
  onRerender: () => void;
  onPublish: (levelFile: string, level: LevelData, minMoves: number) => Promise<void>;
}): void {
  const { container, ed, canPublish, onRerender, onPublish } = opts;

  container.querySelectorAll<HTMLButtonElement>('[data-ed-tool]').forEach((b) =>
    b.addEventListener('click', () => { ed.tool = b.dataset.edTool as EditorTool; onRerender(); }),
  );
  container.querySelectorAll<HTMLButtonElement>('[data-ed-color]').forEach((b) =>
    b.addEventListener('click', () => { ed.color = b.dataset.edColor as BikeColor; onRerender(); }),
  );
  container.querySelectorAll<HTMLButtonElement>('[data-ed-dir]').forEach((b) =>
    b.addEventListener('click', () => { ed.direction = b.dataset.edDir as Direction; onRerender(); }),
  );
  container.querySelector<HTMLSelectElement>('#ed-key-opt')?.addEventListener('change', (e) => {
    ed.keyOption = (e.target as HTMLSelectElement).value as '' | KeyColor;
  });
  container.querySelector<HTMLInputElement>('#ed-tarp')?.addEventListener('change', (e) => {
    ed.mysteryTarp = (e.target as HTMLInputElement).checked;
  });
  container.querySelector<HTMLInputElement>('#ed-sig-period')?.addEventListener('change', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    if (Number.isInteger(v) && v >= 1 && v <= 8) ed.signalPeriod = v;
  });

  const syncMeta = () => {
    ed.result = null;
    ed.jsonError = null;
    onRerender();
  };
  container.querySelector<HTMLInputElement>('#ed-id')?.addEventListener('change', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    if (Number.isInteger(v) && v >= 1 && v <= 999) { ed.level.id = v; syncMeta(); }
  });
  container.querySelector<HTMLInputElement>('#ed-name')?.addEventListener('change', (e) => {
    ed.level.name = (e.target as HTMLInputElement).value.trim() || `Level ${ed.level.id}`;
    syncMeta();
  });
  container.querySelector<HTMLInputElement>('#ed-city')?.addEventListener('change', (e) => {
    ed.level.city = (e.target as HTMLInputElement).value.trim() || undefined;
    syncMeta();
  });
  container.querySelector<HTMLSelectElement>('#ed-theme')?.addEventListener('change', (e) => {
    ed.level.bgTheme = (e.target as HTMLSelectElement).value as VietnamThemeId;
    syncMeta();
  });
  container.querySelector<HTMLSelectElement>('#ed-cols')?.addEventListener('change', (e) => {
    ed.level.cols = Number((e.target as HTMLSelectElement).value);
    syncMeta();
  });
  container.querySelector<HTMLSelectElement>('#ed-rows')?.addEventListener('change', (e) => {
    ed.level.rows = Number((e.target as HTMLSelectElement).value);
    syncMeta();
  });
  container.querySelector<HTMLInputElement>('#ed-dock')?.addEventListener('change', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    if (Number.isInteger(v) && v >= 3 && v <= 10) { ed.level.dockCapacity = v; syncMeta(); }
  });

  container.querySelectorAll<HTMLButtonElement>('[data-ed-x]').forEach((b) =>
    b.addEventListener('click', () => {
      applyGridClick(ed, Number(b.dataset.edX), Number(b.dataset.edY));
      onRerender();
    }),
  );

  container.querySelector<HTMLButtonElement>('#btn-ed-q-add')?.addEventListener('click', () => {
    const g = (ed.level.garages ?? [])[ed.selectedGarageIdx] ?? (ed.level.garages ?? [])[0];
    if (!g) return;
    g.queue.push(ed.color);
    syncMeta();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-ed-q-rm]').forEach((b) =>
    b.addEventListener('click', () => {
      const g = (ed.level.garages ?? [])[ed.selectedGarageIdx] ?? (ed.level.garages ?? [])[0];
      if (!g) return;
      g.queue.splice(Number(b.dataset.edQRm), 1);
      syncMeta();
    }),
  );

  container.querySelector<HTMLButtonElement>('#btn-ed-sample')?.addEventListener('click', () => {
    ed.level = createSampleLevel26();
    ed.result = null;
    ed.jsonError = null;
    onRerender();
  });
  container.querySelector<HTMLButtonElement>('#btn-ed-clear')?.addEventListener('click', () => {
    ed.level.bikes = [];
    ed.level.obstacles = [];
    ed.level.signals = [];
    ed.level.garages = [];
    ed.result = null;
    ed.jsonError = null;
    onRerender();
  });

  container.querySelector<HTMLTextAreaElement>('#ed-json-area')?.addEventListener('change', (e) => {
    try {
      const parsed = JSON.parse((e.target as HTMLTextAreaElement).value) as LevelData;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.bikes)) {
        ed.jsonError = 'Missing bikes array';
      } else {
        ed.level = parsed;
        ed.jsonError = null;
        ed.result = null;
      }
    } catch (err) {
      ed.jsonError = err instanceof Error ? err.message : 'Invalid JSON';
    }
    onRerender();
  });

  container.querySelector<HTMLButtonElement>('#btn-ed-validate')?.addEventListener('click', () => {
    const errors = validateLevelSchema(ed.level);
    if (errors.length > 0) {
      ed.result = { errors, solve: null, randomWinRate: null };
    } else {
      const solve = solveLevel(ed.level, 40000);
      const randomWinRate = solve.solvable ? estimateRandomWinRate(ed.level, 200) : 0;
      ed.result = { errors: [], solve, randomWinRate };
    }
    onRerender();
  });

  container.querySelector<HTMLButtonElement>('#btn-ed-download')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(ed.level, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `level-${ed.level.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  if (canPublish) {
    container.querySelector<HTMLButtonElement>('#btn-ed-publish')?.addEventListener('click', async () => {
      if (!ed.result?.solve?.solvable || !ed.result.solve.minMoves) return;
      ed.publishing = true;
      onRerender();
      try {
        await onPublish(`level-${ed.level.id}.json`, ed.level, ed.result.solve.minMoves);
      } finally {
        ed.publishing = false;
        onRerender();
      }
    });
  }
}
