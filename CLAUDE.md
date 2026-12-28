# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
**Bike Match – Traffic Puzzle** is an independent personal project combining **Traffic Unblock** and **7-slot Match-3 Dock** mechanics on the Web (Vite + TypeScript + Three.js + Canvas 2D), featuring Vietnamese landmark themes, 10 progressive JSON-driven levels, an interactive 3D motorbike showcase, hybrid Supabase cloud sync, and an automated level solvability checker.

## Essential Commands
```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server
npm run build        # Type-check (tsc) and build production bundle to dist/
npm run solve        # Run solver against all levels in public/levels/
npm run test:unit    # Run Vitest unit tests for src/core/
npm run test:backend # Run Node backend/schema tests
npm run test:e2e     # Run Playwright E2E smoke flow
```

## Architecture & Invariants
1. **Strict Separation of Core Logic (`src/core/`)**:
   - `src/core/types.ts` and `src/core/engine.ts` must remain **pure TypeScript** with zero DOM, Canvas, or PixiJS imports so both the browser app and Node.js solver (`src/solver/solve.ts`) share the exact same rules.
2. **Single Source of Truth for Levels (`public/levels/`)**:
   - All levels live in `public/levels/level-*.json` and are indexed by `public/levels/manifest.json`.
   - Never place level files outside `public/`, otherwise `vite build` will not copy them into `dist/`.
   - Adding a new level must require **zero code changes**—only adding a JSON file and listing it in `manifest.json`.
3. **AI Log, Memory & Rules**:
   - Every bug, edge case, or AI-generated mistake encountered and resolved **must** be documented in `docs/AI_LOG.md`.
   - Cross-session architectural decisions and current progress live in `.agents/memory/MEMORY.md`.
   - Always follow `.agents/rules/architecture-and-modularity.md` and `.agents/rules/workflow-and-git.md` (verify build/solve/tests → update logs → commit with Conventional Commits → `git push` upon finishing each task; never commit `.env`, secrets, or `.agents/skills/`).

## Skills Reference (`.agents/skills/` — 25 Curated Skills, gitignored)
See [docs/AI_SKILLS.md](./docs/AI_SKILLS.md) for download links and quick import scripts across machines (curated from `gamedev-skills/awesome-gamedev-agent-skills`, `pixijs/pixijs-skills`, and `supabase/agent-skills`).
- Start with `.agents/skills/router/SKILL.md` when routing an open-ended gamedev task (keep this project locked to **Web TypeScript + HTML5 Canvas 2D + Three.js**).
- Installed skills: `router`, `game-loop`, `web-game-playtest`, `game-docs`, `puzzle`, `level-design`, `input-systems`, `game-feel`, `game-visuals`, `create-game-assets`, `game-ui-ux`, `audio-design`, `shader-programming`, `camera-systems`, `threejs-scene-setup`, `threejs-materials-lighting`, `threejs-gltf-loading`, `pixijs-rendering`, `pixijs`, `pixijs-sound`, `save-systems`, `performance-optimization`, `itch-publish`, `supabase`, `supabase-postgres-best-practices`.
