---
trigger: always_on
---

# Project Architecture & Code Modularity Rules

## 1. File Size & Complexity Limits (Mandatory)
- **`src/main.ts` MUST remain a thin bootstrap/coordinator (< 600 lines, hard cap 1,000 lines).** Never dump screen renderers, shop catalogs, settings handlers, or level-loading logic directly into `main.ts`.
- **`index.html` MUST stay under 700 lines** (prefer `< 500` lines). Repetitive UI cards/lists belong in `src/ui/screens/*.ts`, not hardcoded HTML blocks.
- **Any single `.ts` module SHOULD stay under 500 lines** (hard cap `800` lines for renderers). Split large renderers or controllers by responsibility before adding new features.
- **No monolithic CSS:** keep `src/style.css` modularized (or split into `src/styles/*.css` imported by `src/style.css`) when adding major UI sections.

## 2. Directory Responsibilities
- `src/core/` — **Pure TypeScript game logic & types** (`types.ts`, `engine.ts`, `solver.ts`). Zero DOM, Canvas, `window`, or `localStorage` dependencies so `npm run solve` runs identically in Node.js.
- `src/state/` — Persistent `PlayerProfile`, booster pricing, streak multipliers, and 30-minute heart regen logic (`player-profile.ts`).
- `src/io/` — Data & platform I/O: level JSON loader (`levels.ts`), Browser/Capacitor notifications (`notifications.ts`).
- `src/audio/` — Web Audio SFX & multi-track BGM router (`sfx.ts`).
- `src/render/` — Canvas 2D / Three.js / PixiJS rendering (`game-view.ts`, `theme-backdrop.ts`, `home-bike-3d.ts`, `spritesheet.ts`).
- `src/ui/` — Icons (`icons.ts`), design tokens (`design-tokens.ts`), and per-screen DOM controllers (`ui/screens/shop.ts`, `ui/screens/social.ts`, `ui/screens/settings.ts`).
- `src/solver/` — Headless CLI solver (`solve.ts`).
- `public/levels/` — Data-only level JSONs (`manifest.json`, `level-*.json`). Adding a new level must NEVER require editing `.ts` files.

## 3. Coding & Verification Checklist
- Before finishing any task:
  1. `npm run build` (`tsc && vite build`) passes with 0 errors.
  2. `npm run solve` reports `SOLVABLE` for every level in `public/levels/manifest.json` and `PASS` on all invariants.
  3. No file in `src/` exceeds 1,000 lines (`main.ts` stays slim).
