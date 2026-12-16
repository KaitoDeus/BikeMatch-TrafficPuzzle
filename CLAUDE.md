# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
**Bike Match – Traffic Puzzle** is a 72-hour Builder assignment recreating the core mechanic of *Car Match – Traffic Puzzle* on the Web (Vite + TypeScript), with 5 progressive levels, JSON-driven level data, and an automated BFS level solvability checker.

## Essential Commands
```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server
npm run build      # Type-check (tsc) and build production bundle to dist/
npm run solve      # Run BFS solvability checker against all levels in public/levels/
```

## Architecture & Invariants
1. **Strict Separation of Core Logic (`src/core/`)**:
   - `src/core/types.ts` and `src/core/engine.ts` must remain **pure TypeScript** with zero DOM, Canvas, or PixiJS imports so both the browser app and Node.js solver (`src/solver/solve.ts`) share the exact same rules.
2. **Single Source of Truth for Levels (`public/levels/`)**:
   - All levels live in `public/levels/level-*.json` and are indexed by `public/levels/manifest.json`.
   - Never place level files outside `public/`, otherwise `vite build` will not copy them into `dist/`.
   - Adding a 6th level must require **zero code changes**—only adding a JSON file and listing it in `manifest.json`.
3. **AI Log & Persistent Memory**:
   - Every bug, edge case, or AI-generated mistake encountered and resolved **must** be documented in `AI_LOG.md`.
   - Cross-session architectural decisions and current progress live in `.agents/memory/MEMORY.md`.

## Skills Reference (`.agents/skills/` — 85 Skills Installed)
The full catalog from `gamedev-skills/awesome-gamedev-agent-skills` (**82 skills + `router`**) plus official `pixijs/pixijs-skills` (**`pixijs` + `pixijs-sound`**) is installed in `.agents/skills/`.
- Start with `.agents/skills/router/SKILL.md` when routing an open-ended gamedev task (keep this project locked to **Web TypeScript + HTML5 Canvas 2D**; ignore Unity/Godot/Unreal/Roblox engine skills unless asked).
- Key skills for this codebase: `router`, `game-loop`, `puzzle`, `level-design`, `game-feel`, `game-visuals`, `create-game-assets`, `game-ui-ux`, `audio-design`, `save-systems`, `input-systems`, `performance-optimization`, `web-game-playtest`, `prototype-fast`, `itch-publish`, `pixijs`, `pixijs-sound`.
