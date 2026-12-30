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

## 3. Latest Verified Metrics (`v1.0.0` · `2026-12-30`)
- `npm run solve`: **30/30 `SOLVABLE`**, Undo immutability (1,000 moves) & Booster color-triplet invariant (300 states): **`PASS`**.
- `npm run test:unit`: **`23/23 PASS`** (`7` files) · `npm run test:backend`: **`21/21 PASS`** (`001..009`, OWASP RBAC, Edge Functions) · `npm run validate:glb`: **`PASS`**.
- `npm run test:e2e`: **`4/4 PASS`** · `npm run test:e2e:admin`: **`5/5 PASS`** · `npm run build`: **`PASS` (`1.46s`)**.
- **Android APK (`v1.0.0`):** `dist-mobile/BikeMatch-TrafficPuzzle-v1.0.0-debug.apk` (`11.48 MB`, `BUILD SUCCESSFUL`, gitignored); `ios/` Xcode project synced and ready for macOS archive.

## 4. Release Status (`v1.0.0` Wrapped)
- [x] `v0.1.0`..`v0.5.0`: Core engine, PBR sprites, Three.js showroom, 25 levels, Daily Challenge, EN/VI i18n, 1–3 stars, 24/7 Ops Console with 3-tier RBAC (`001..008`).
- [x] `v0.6.0`..`v0.6.1`: Levels 26–30 (`30/30`), Level Analytics v2 (`009`), `publish-level` v2, Visual Level Editor, PWA `sw.js`, `14/16` bespoke AI vistas, 6-bike 3D geometry & shadow fixes (`8/8 PASS`), all non-`main.ts` modules `<= 500` lines (`main.ts` `534`).
- [x] `v1.0.0`: Capacitor v6 `android/` + `ios/`, `@capacitor/local-notifications@6.1.3`, generated icons (PWA + Android 5 densities + `ic_stat_bike.png` + iOS `1024×1024`), `privacy.html` / `terms.html`, `mobile-build.yml`, `docs/MOBILE_RELEASE.md`, verified local debug APK (`11.48 MB`).
- [ ] Deferred/Optional post-`v1.0.0`: External secrets (`OPS_CRON_SECRET`, HaveIBeenPwned, GitHub Auto-PR, L26–30 upload to `levels` bucket), optional `Quy Nhon`/`Con Dao` bespoke AI regen, optional `.glb` bikes, signed store submissions (AdMob/RevenueCat/Sentry).
