# AGENTS.md

> Standard instructions for every AI coding agent (Antigravity, Codex, Cursor, Windsurf, etc.) working inside **Bike Match – Traffic Puzzle**.

## 1. Context & Goals
- Independent personal project (**Personal Project**) combining traffic-unblock pathfinding and a 7-slot match-3 dock themed around Vietnamese landmarks.
- Core principles:
  1. Rule-accurate gameplay with clear win/loss states, replay support, and responsive desktop + mobile controls.
  2. **Data-driven levels:** `public/levels/level-1.json` .. `level-6.json` indexed by `public/levels/manifest.json`; adding a new level requires zero code edits (only a JSON file and a manifest entry).
  3. **Automated solver:** `npm run solve` checks `SOLVABLE` status, `minMoves`, `randomWinRate`, and Undo/Booster invariants across every level.
  4. **Documentation in English & AI log:** Keep all repository documentation in English and record bugs, test findings, and fixes in `docs/AI_LOG.md`.

## 2. Architecture & Mandatory Rules
- `src/core/` — **Pure TypeScript logic** (zero DOM, Canvas, or PixiJS imports), shared between the browser app and Node.js CLI (`src/solver/solve.ts`).
- `src/state/` — Persistent `PlayerProfile`, booster pricing, streak multipliers, and 30-minute heart regeneration.
- `src/io/` — JSON level loader (`levels.ts`), Browser & Capacitor notifications (`notifications.ts`).
- `src/render/` — Canvas 2D (`game-view.ts`, `theme-backdrop.ts`, `spritesheet.ts`) and Three.js 3D showroom (`bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`).
- `src/services/` — Hybrid Supabase client (`backend-client.ts`) and monetization adapters (`monetization.ts`).
- `src/ui/` — Icons, design tokens, tab navigation, and per-screen controllers (`ui/screens/shop.ts`, `social.ts`, `settings.ts`).
- `src/solver/` — Headless BFS/heuristic CLI solver (`solve.ts`).
- `public/levels/` — Single source of truth for `vite dev`, `vite build` (`dist/levels/`), and `npm run solve`.
- `.agents/rules/` — Architecture constraints (`architecture-and-modularity.md`: `main.ts` < 600 lines, hard cap 1,000; modules `< 500` lines) and workflow/Git rules (`workflow-and-git.md`: verify, log, commit & push after every completed task).
- `.agents/skills/` — Curated **25 AI Skills** (gitignored; download links and quick import scripts in [docs/AI_SKILLS.md](./docs/AI_SKILLS.md)).
- `.agents/memory/MEMORY.md` — Persistent cross-session architecture and milestone memory.

### Verification & Completion Checklist (see `.agents/rules/workflow-and-git.md`)
1. `npm run build` (`tsc && vite build`) passes with zero TypeScript errors.
2. `npm run solve` reports `SOLVABLE` for every level in `public/levels/manifest.json` (plus targeted `test:unit` / `test:backend` / `test:e2e` matching touched areas).
3. Update `docs/AI_LOG.md` with issues found and fixes applied; update `.agents/memory/MEMORY.md` on architectural/rule/level changes and `docs/AI_SKILLS.md` on skill changes.
4. **Commit (Conventional Commits) & `git push`** after each completed task (never commit `.env`, secrets, `supabase/.temp/`, `*.pdf`, or `.agents/skills/`; never force-push).

## 3. Curated AI Skills (`.agents/skills/` — 25 skills, gitignored)
See [docs/AI_SKILLS.md](./docs/AI_SKILLS.md) for upstream URLs and cross-machine setup scripts (`gamedev-skills/awesome-gamedev-agent-skills`, `pixijs/pixijs-skills`, `supabase/agent-skills`).
- **Routing & Testing:** `router` (keep the stack locked to Web TypeScript + HTML5 Canvas 2D + Three.js), `game-loop`, `web-game-playtest`, `game-docs`.
- **Gameplay & Puzzle:** `puzzle`, `level-design`, `input-systems`.
- **Visuals, Assets, UI & Audio:** `game-feel`, `game-visuals`, `create-game-assets`, `game-ui-ux`, `audio-design`, `shader-programming`, `camera-systems`.
- **Web 3D/2D:** `threejs-scene-setup`, `threejs-materials-lighting`, `threejs-gltf-loading`, `pixijs-rendering`, `pixijs`, `pixijs-sound`.
- **Saves, Performance, Publishing & Backend:** `save-systems`, `performance-optimization`, `itch-publish`, `supabase`, `supabase-postgres-best-practices`.
