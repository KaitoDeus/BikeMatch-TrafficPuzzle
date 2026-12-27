# Project Memory (`Bike Match – Traffic Puzzle`)

> Persistent cross-session memory covering architecture, verified metrics, and milestones for this personal project.

## 1. Core Facts
- **Project Type:** Independent personal project (**Personal Project**).
- **Genre:** Traffic Unblock + 7-slot Match-3 Dock set across Vietnamese landmarks.
- **Current Stack:** Vite + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + Three.js r187 + HiDPI HTML5 Canvas 2D + Web Audio API + Supabase (Hybrid Local-First) + Vitest + Playwright + Node.js CLI Solver.
- **Live URLs:** https://bikematch-trafficpuzzle.vercel.app/ (Vercel) · https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/ (GitHub Pages).

## 2. Current Architecture
- **`src/core/` (Pure TypeScript, 0 DOM):**
  - `types.ts`: `BikeEntity` (1–2 cells), `ObstacleCell`, `GarageSpawner` (sequential spawners, `hasKey` / `lockedByKey`), `GameState`, `TapOutcome`.
  - `engine.ts`: `findBlocker` (4-way BFS to bottom exit row), `canBikeExit`, `applyTap`, `stashDockToReserve`, `applyReserveTap`, `shuffleBoardColors`, `useMagnet` (unlocks key-locked garages if a key-bearing bike is pulled), `unlockExtraDockSlot`, immutable `cloneState` for Undo.
  - `solver.ts`: `validateLevelSchema`, `solveFromState` (canonical multiset hash + heuristic best-first search), `estimateRandomWinRate` (500-run Monte Carlo).
- **`src/render/` & `src/audio/`:**
  - `spritesheet.ts`: Loads PBR PNG spritesheet (`public/assets/spritesheet/vehicles.png` `1024×512` RGBA + `atlas.json`) with SVG fallback.
  - `game-view.ts` & `theme-backdrop.ts`: 60fps HiDPI Canvas 2D (`devicePixelRatio`), contact AO shadows, metallic Dock/Reserve trays, Bezier flight animations + exhaust puffs + `BIKE MATCH!` fireworks.
  - `bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`: Interactive Three.js r187 showroom (`THREE.Timer`, `PCFShadowMap` `2048×2048`, `RoomEnvironment`, grounded transparent `ShadowMaterial` synced to bike `baseY`), 6 sculpted lofted bikes, procedural canvas PBR maps, and inertia-damped 360° drag rotation over `9:16` portrait backdrops (`src/assets/bg-*-portrait.webp`, `720×1280`).
  - `sfx.ts`: Web Audio API SFX & per-screen BGM (`src/assets/audio/`).
- **`src/services/` & `supabase/`:**
  - `backend-client.ts`, `monetization.ts`, migrations `001..003` (`(select auth.uid())` RLS, FK indexes, Realtime clans/leaderboard), Edge Functions `verify-win` & `verify-receipt`.
- **`public/levels/`:**
  - `manifest.json` + `level-1.json` .. `level-6.json` (adding a level requires only a new JSON file and manifest entry).

## 3. Latest Verified Metrics (`npm run solve`)
1. `level-1.json`: `SOLVABLE` (`minMoves=9`, `peakDock=3/7`, `randomWinRate=100.0%`, `states=67`)
2. `level-2.json`: `SOLVABLE` (`minMoves=15`, `peakDock=5/7`, `randomWinRate=1.4%`, `states=307`)
3. `level-3.json`: `SOLVABLE` (`minMoves=18`, `peakDock=5/7`, `randomWinRate=0.4%`, `states=235`)
4. `level-4.json`: `SOLVABLE` (`minMoves=18`, `peakDock=5/7`, `randomWinRate=0.2%`, `states=212`)
5. `level-5.json`: `SOLVABLE` (`minMoves=24`, `peakDock=4/7`, `randomWinRate=4.0%`, `states=221`)
6. `level-6.json`: `SOLVABLE` (`minMoves=27`, `peakDock=4/7`, `randomWinRate=0.0%`, `states=633`)
- Undo immutability (1,000 random moves) & Booster color-triplet invariant (300 states): `PASS`.
- Automated suites: `npm run test:unit` (`8/8 PASS`), `npm run test:backend` (`11/11 PASS`), `npm run test:e2e` (`1/1 PASS`).

## 4. Current Status
- [x] Core Engine + Solver + 4 Boosters (`Undo`, `Shuffle`, `Park 3`, `Magnet`) + 3 error hearts + 3-minute timer + repeatable 8th dock slot.
- [x] 6 JSON-driven levels (`Hanoi`, `Da Nang`, `Hue`, `Nha Trang`, `Ho Chi Minh City`, `Phu Quoc`) with sequential unlocks in *Vietnam Journey*.
- [x] PBR asset pack (`vehicles.png`, six `640×640` showcase WebPs, obstacle PNGs), six `9:16` portrait backdrops (`720×1280` `bg-*-portrait.webp`), and interactive 360° Three.js r187 showroom without opaque turntable disc.
- [x] Desktop outer `body` background preserved as dark midnight-slate gradient (`#090e1a → #131d36 → #070b14`).
- [x] 9-screen UI, looping video Tutorial, `BIKE MATCH!` (2s) celebration, **25 curated AI Skills** in `.agents/skills/` (gitignored; setup guide in `AI_SKILLS.md`), and `always_on` rules in `.agents/rules/`.
- [x] Hybrid Supabase Backend (Anonymous Guest + Google OAuth, Realtime Leaderboard & Clans Hub), GitHub Actions CI/CD, and Vercel / GitHub Pages deployment.
- [ ] Next steps: Native Android/iOS packaging via Capacitor, real AdMob / Play Billing / StoreKit SDKs, and optional bespoke artwork for yellow `Aero Glide 160` and painterly `hue`/`nhatrang`/`hcmc` scenes.
