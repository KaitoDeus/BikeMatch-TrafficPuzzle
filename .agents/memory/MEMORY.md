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
- **`public/levels/` & Daily Challenge:**
  - `manifest.json` + `level-1.json` .. `level-25.json` (data-driven across 16 Vietnamese cities), plus `src/core/daily-challenge.ts` (UTC date-seeded puzzle generator, streak tracking, live `daily_challenge_scores` leaderboard).
- **Modularity & Bundle Optimization (2026-12-29):**
  - `src/core/engine.ts` (`477` lines) + `src/core/engine-boosters.ts` (`406` lines); `src/render/game-view.ts` (`683` lines) + `src/render/game-view-bikes.ts` (`205` lines, dedicated `bike-2h-*` horizontal Cargo rendering).
  - `public/assets/spritesheet/vehicles.png` (`1024×1024` RGBA) includes 6 bespoke horizontal 2-cell Cargo sprites (`bike-2h-{red,blue,green,yellow,purple,orange}`) alongside 1-cell bikes, barrier, and garage.
  - `home.mp3` (`593.5 KB`) and `gameplay.mp3` (`1.78 MB`) loudness-normalized (`-18 LUFS / -1.5 dBTP`, `-75%` size reduction).
  - `src/render/home-bike-3d.ts` dynamically imported (`index-*.js`: `177.38 kB` / `53.44 kB` gz; `three-*.js`: `600.51 kB` lazy chunk).
- **Live Supabase (`llzkusczctwnraxnjiej`):** Migrations `001..005` applied live (**12/12 RLS**, `security_invoker` view, public `levels` bucket, `verify-win` v5 & `verify-receipt` v4 `ACTIVE`).

## 3. Latest Verified Metrics (`2026-12-29`)
- `npm run solve`: **25/25 `SOLVABLE`**, Undo immutability (1,000 moves) & Booster color-triplet invariant (300 states): **`PASS`**.
- `npm run test:unit`: **`20/20 PASS`** (`6` files, incl. `levels-io`, `escape-html`, `daily-challenge`).
- `npm run test:backend`: **`13/13 PASS`** (`001..005`, hardened Edge Functions).
- `npm run test:e2e`: **`4/4 PASS`** (full main flow + Daily Challenge + Zero-heart Shop redirect + `390×844` mobile HUD).
- `npm run build`: **`PASS` (`1.21s`)**.

## 4. Current Status
- [x] P1: Live Supabase `004` + `005` migrations, public `levels` bucket, real receipt verification (`verify-receipt` v4), strict client entitlement gating.
- [x] P2: Levels 11–25 (*Da Lat → HCMC Grand Tour*), UTC Daily Challenge + Leaderboard tab, `engine-boosters.ts` & `game-view-bikes.ts` splits, expanded unit & E2E tests.
- [x] P3: Horizontal 2-cell Cargo `bike-2h-*` sprites, painterly Nha Trang/HCMC vistas, seamless cosine-feathered portraits, yellow fairing cleanup, `-75%` MP3 compression (`-18 LUFS`), lazy-loaded Three.js, refined trophy icon, Playwright QA.
- [x] Polish & Depth Pass (`2026-12-29`): **12/16 bespoke painterly AI vistas + 4 distinct graded variants**, accurate `Obstacles` icons (`padlock`, `signal`, `tarp`), **EN/VI i18n**, **1–3 stars**, **7-day login calendar & 3 Daily Quests**, **Daily Share + live migration `006` `UPDATE` policy**, mechanic SFX (`playKeyUnlock`, `playSignalFlip`, `playTarpReveal`, `playStarChime`) + `#btn-gameplay-mute`, tuned L11–20 curve, WCAG `:focus-visible` + ARIA audit (`0` errors), fresh `docs/mockups/*.webp`, `check_docs.py` `0` errors.
- [x] 24/7 Ops & Progress Dashboard (`2026-12-29`): Standalone Vite multi-page `dashboard.html` (`src/dashboard/*`), live migration `007` (`service_health_logs`, `get_ops_summary`, `get_level_funnel`), live `health-check` Edge Function v1 (`ACTIVE`, Discord/Telegram optional webhooks, 30s rate limit), 15-min `ops-heartbeat.yml` cron, `public/dashboard-metrics.json` (25/25 `SOLVABLE`).
- [ ] Remaining: User-side GitHub Secrets/PR toggle, upload 25 level JSONs to `levels` bucket (currently flagged `400` by live `health-check`!), optional Discord/Telegram webhook secrets, optional bespoke regen for `quynhon`/`catba`/`condao`/`phongnha`, optional Blender `.glb` bikes, and P4 Capacitor native packaging.
