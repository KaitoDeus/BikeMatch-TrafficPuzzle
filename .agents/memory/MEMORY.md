# Project Memory (`Bike Match – Traffic Puzzle`)

> Persistent cross-session memory covering architecture, verified metrics, and milestones for this personal project.

## 1. Core Facts
- **Project Type:** Independent personal project (**Personal Project**).
- **Genre:** Traffic Unblock + 7-slot Match-3 Dock set across Vietnamese landmarks.
- **Current Stack:** Vite + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + Three.js r187 + HiDPI HTML5 Canvas 2D + Web Audio API + Supabase (Hybrid Local-First) + Vitest + Playwright + Node.js CLI Solver.
- **Live URLs:** https://bikematch-trafficpuzzle.vercel.app/ (Vercel) · https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/ (GitHub Pages).

## 2. Current Architecture
- **`src/core/` (Pure TypeScript, 0 DOM):**
  - `types.ts`: `BikeEntity` (1–2 cells, `hasKey`/`keyColor`, `hiddenColor`/`revealed`), `ObstacleCell`, `TrafficSignal`, `GarageSpawner` (sequential spawners, `lockedByKey`/`lockColor`), `VietnamThemeId` (10 cities), `GameState`, `TapOutcome`.
  - `engine.ts`: `findBlocker` (4-way BFS from all occupied bike cells, honoring red `TrafficSignal` phases), `canBikeExit`, `applyTap`, `stashDockToReserve`, `applyReserveTap` (with deadlock detection), `shuffleBoardColors`, `applyMagnet` (colored key unlocks + mystery reveal), `unlockExtraDockSlot`, immutable `cloneState`.
  - `solver.ts`: `validateLevelSchema` (bounds, overlaps, `%3` colors, signal periods, matching key/lock pairs), `solveFromState` (canonical hash including lock colors, reveal flags & signal cycle phase), `estimateRandomWinRate` (500-run Monte Carlo).
- **`src/render/` & `src/audio/`:**
  - `spritesheet.ts`: Loads PBR PNG spritesheet (`public/assets/spritesheet/vehicles.png` `1024×512` RGBA + `atlas.json`) with SVG fallback (including `bike-2cell-*.svg` for Cargo).
  - `game-view.ts`, `board-types.ts`, `board-vfx.ts`, `board-trays.ts`, `board-mechanics.ts`, `theme-backdrop.ts`: 60fps HiDPI Canvas 2D (`devicePixelRatio`), colored keys/padlocks, traffic signal lamps with countdown pips, mystery tarp covers, contact AO shadows, metallic Dock/Reserve trays, Bezier flight animations + exhaust puffs + fireworks.
  - `bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`: Interactive Three.js r187 showroom (`THREE.Timer`, `PCFShadowMap` `2048×2048`, `RoomEnvironment`, grounded transparent `ShadowMaterial` synced to bike `baseY`), 6 sculpted lofted bikes, procedural canvas PBR maps, and inertia-damped 360° drag rotation over `9:16` portrait backdrops (`src/assets/bg-*-portrait.webp`, `720×1280`).
  - `sfx.ts`: Web Audio API SFX & per-screen BGM (`src/assets/audio/`).
- **`src/services/` & `supabase/`:**
  - `backend-client.ts` barrel (`supabase-auth.ts`, `cloud-save.ts`, `clans-api.ts`), `monetization.ts`, migrations `001..003`, hardened Edge Functions `verify-win` & `verify-receipt` (split `authClient` vs `adminClient`).
- **`public/levels/`:**
  - `manifest.json` + `level-1.json` .. `level-10.json` (data-driven across 10 Vietnamese cities).

## 3. Latest Verified Metrics (`npm run solve`)
1. `level-1.json` (*Hanoi*, `4×4`): `SOLVABLE` (`minMoves=9`, `peakDock=3/7`, `randomWinRate=100.0%`, `states=67`)
2. `level-2.json` (*Da Nang*, `5×5`): `SOLVABLE` (`minMoves=15`, `peakDock=2/7`, `randomWinRate=49.2%`, `states=175`)
3. `level-3.json` (*Hue*, `5×5`): `SOLVABLE` (`minMoves=18`, `peakDock=5/7`, `randomWinRate=31.0%`, `states=132`)
4. `level-4.json` (*Nha Trang*, `5×5`): `SOLVABLE` (`minMoves=18`, `peakDock=3/7`, `randomWinRate=11.2%`, `states=187`)
5. `level-5.json` (*Ho Chi Minh*, `5×6`): `SOLVABLE` (`minMoves=24`, `peakDock=4/7`, `randomWinRate=4.0%`, `states=221`)
6. `level-6.json` (*Phu Quoc*, `6×5`): `SOLVABLE` (`minMoves=27`, `peakDock=5/7`, `randomWinRate=0.2%`, `states=397`)
7. `level-7.json` (*Hoi An*, `6×5`, Multi-Key Gold/Cyan): `SOLVABLE` (`minMoves=24`, `peakDock=4/7`, `randomWinRate=1.0%`, `states=407`)
8. `level-8.json` (*Sa Pa*, `6×6`, Traffic Signals): `SOLVABLE` (`minMoves=27`, `peakDock=5/7`, `randomWinRate=0.0%`, `states=628`)
9. `level-9.json` (*Ha Long*, `6×6`, Mystery Tarps + Ruby Lock): `SOLVABLE` (`minMoves=27`, `peakDock=4/7`, `randomWinRate=0.0%`, `states=548`)
10. `level-10.json` (*Can Tho*, `6×6`, 2-Cell Cargo + Signals + Multi-Key): `SOLVABLE` (`minMoves=27`, `peakDock=3/7`, `randomWinRate=0.0%`, `states=583`)
- Undo immutability (1,000 random moves) & Booster color-triplet invariant (300 states): `PASS`.
- Automated suites: `npm run test:unit` (`14/14 PASS`), `npm run test:backend` (`11/11 PASS`), `npm run test:e2e` (`1/1 PASS`, `28.9s`), `npm run build` (`PASS`).

## 4. Current Status
- [x] Phase 1: P0 security/logic fixes (Edge Function client split, XSS escaping, zero-heart gate, reserve deadlock, `supabase/.temp` cleanup), legacy cleanup (`pixi.js`, `gsap`, 12 unused files), and modular refactors.
- [x] Phase 2: 4 new mechanics (Multi-Key Colored Locks, Traffic Signals, Mystery Bikes, 2-cell Cargo BFS upgrade), rebalanced Levels 2–6, and Levels 7–10 (*Hoi An*, *Sa Pa*, *Ha Long*, *Can Tho*).
- [x] 9-screen UI, looping video Tutorial (`Obstacles` expanded for Phase 2 mechanics), **25 curated AI Skills** (`docs/AI_SKILLS.md`), and `always_on` rules.
- [x] Phase 3: Bespoke yellow `Aero Glide 160` sprite, painterly AI *Hue* backdrop, 4 new city WebPs + `9:16` portraits (`hoian`, `sapa`, `halong`, `cantho`), optional `.glb` loader (`bike-gltf-loader.ts` + `public/assets/models/manifest.json`), and Supabase migration `004_social_realtime.sql` (`clan-hub.ts`, live heart donations, quick-chat, Streak Rivals RPC).
- [ ] Next: Author optional custom `.glb` showroom motorcycles, push migrations `001..004` to live Supabase when linked, and add native Capacitor Android/iOS builds + production AdMob/Billing SDKs.
