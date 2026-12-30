# Bike Match – Traffic Puzzle

> An independent personal project (**Personal Project**) — a traffic-unblock and 7-slot match-3 dock puzzle game set across iconic Vietnamese landmarks, featuring JSON-driven levels decoupled from game code, an interactive 360° **Three.js** 3D motorbike showroom, a hybrid **Supabase** backend, and an automated CLI solvability checker (`npm run solve`).

- **Live Demo (Vercel — Primary):** https://bikematch-trafficpuzzle.vercel.app/
- **24/7 Ops & Progress Dashboard:** https://bikematch-trafficpuzzle.vercel.app/dashboard.html
- **Live Demo (GitHub Pages — Mirror):** https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/
- **Source Code (GitHub):** https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle
- **Docs:** [CHANGELOG.md](./CHANGELOG.md) · [MOBILE_RELEASE.md](./docs/MOBILE_RELEASE.md) · [METRICS.md](./docs/METRICS.md) · [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) · [ROADMAP.md](./docs/ROADMAP.md) · [HISTORY.md](./docs/HISTORY.md) · [AI_LOG.md](./docs/AI_LOG.md) · [AI_SKILLS.md](./docs/AI_SKILLS.md) · [CONTRIBUTING.md](./docs/CONTRIBUTING.md) · [Privacy](./public/privacy.html) · [Terms](./public/terms.html) · [License (MIT)](./LICENSE)

---

## Live Mockups & Real Screenshots

> Captured directly from running builds via Playwright Chromium (desktop `1280×720` and mobile `390×844`).

| Home 3D Showroom (Da Lat Painterly + Daily & Rewards) | Mobile Portrait (`390×844`, Ninh Binh) | 7-Day Login & Daily Quests Modal |
| :---: | :---: | :---: |
| ![Home 3D Showroom - Da Lat](./docs/mockups/home-hue-3d.webp) | ![Mobile Home - Ninh Binh](./docs/mockups/home-mobile-halong.webp) | ![Daily Rewards & Quests](./docs/mockups/garage-collection.webp) |

| Level 14 · Cat Ba (Horizontal Cargo & Quick Mute) | Daily Leaderboard (4-Tab Grid) | Home 3D Showroom (Can Tho Painterly) |
| :---: | :---: | :---: |
| ![Level 14 Cat Ba](./docs/mockups/gameplay-l7-hoian.webp) | ![Daily Leaderboard](./docs/mockups/gameplay-l9-halong.webp) | ![Home Can Tho Painterly](./docs/mockups/gameplay-l10-cantho.webp) |

---

## Live Metrics Snapshot (`v1.1.0` · `2026-12-30`)

Full charts, bundle breakdowns, and per-module line counts live in [docs/METRICS.md](./docs/METRICS.md).

| Metric | Verified Value | Source |
| :--- | :--- | :--- |
| **Release & Mobile** | **`v1.1.0`** · Capacitor v6 `android/` (`versionCode 2`, debug APK **`13.92 MB`**) & `ios/` Xcode scaffold + cloud CI (`mobile-build.yml`) | Local & CI |
| **Ops Console (Vercel)** | `/dashboard.html` · 3-tier RBAC (`viewer`/`operator`/`owner`) · Audit Log filters · Level Analytics v2 · Visual Level Editor | Live & E2E |
| **Automated Tests** | `build` `PASS` (`2.19s`) · `solve` **`35/35`** · `validate:glb` **`6/6 OK`** · `unit` `23/23` · `backend` `21/21` · `e2e:admin` `5/5` · `e2e` `4/4` | Local & CI |
| **Production Bundle** | `main` `196.89 kB` (`59.30 kB` gz) · `dashboard` `83.49 kB` (`25.78 kB` gz) · lazy `home-bike-3d` `91.40 kB` · lazy `three` `600.51 kB` (`149.45 kB` gz) · audio `2.43 MB` (`-75%`) · 6 `.glb` bikes (`5.3 MB` total) | `vite build` |
| **Backend & Content** | **`35` levels** · `16` painterly city themes (**`15` bespoke AI** + `1` graded) · PWA (`sw.js`) · EN/VI i18n · 1–3 stars · **`9` Supabase migrations (`001..009`)** · **`4` live Edge Functions (`health-check` v2, `publish-level` v2, `verify-win` v6, `verify-receipt` v5)** | Repo & Supabase |

---

## Product Overview

**Bike Match – Traffic Puzzle** blends two crisp puzzle mechanics: **4-way BFS pathfinding unblock (Traffic Unblock)** and a **7-slot Match-3 collection dock**. All core rules live in pure TypeScript under `src/core/` (zero DOM, Canvas, or Three.js dependencies), shared identically by the browser app, unit tests, and the Node.js CLI solver.

---

## Key Features

### Gameplay & Progression
- **Rule-accurate core loop & `% 3 === 0` color invariant:** Full win/loss states (`dock_full`, 3-minute `timeout`, 3-heart `out_of_hearts`), 4-way BFS exit routing around obstacles, fixed barriers (`obstacles`), sequential garage spawners (`garages`), and **Key-Locked Garages (`hasKey` / `lockedByKey`)**.
- **Repeatable 8th Dock Slot:** Unlock an extra temporary slot using Coins when the 7-slot dock fills up (auto-collapses back to 7 after one bike selection).
- **4 Working Boosters:** *Undo*, *Shuffle*, *Park 3* (3-slot reserve row), and *Magnet* (collects a color triplet, unlocks locked garages if a key-bearing bike is pulled, and locks Undo for fairness).
- **100% Data-Driven Levels:** 10 levels (`level-1.json` .. `level-10.json`) indexed by `public/levels/manifest.json`. Adding a new level requires only a new JSON file and a manifest entry. *Vietnam Journey* locks and unlocks levels sequentially with player progression.
- **4 Advanced Mechanics (Levels 7–10):** **Multi-Key Colored Locks** (`gold` / `cyan` / `ruby`), **Alternating Traffic Signals** (deterministic move-period red/green gates), **Mystery Bikes** (woven tarp covers revealing when adjacent cells clear), and **2-Cell Cargo Haulers** (multi-cell BFS exit pathfinding).

### Visuals, 3D Showroom & Audio
- **Interactive 360° Three.js r187 Showcase (`#home-3d-canvas`):** 6 fictional motorbike models (*Metro Cub 99, Aero Glide 160, Veloce 155, Apex ZX-10, Torino Cafe, Bella Cargo*) sculpted with interpolated 3D lofted shells (`makeLoftedShell`), `LatheGeometry` tires, wire and Y-spoke rims, cross-drilled rotors with calipers, `TubeGeometry` swept exhausts, helical coil-over shocks, procedural canvas PBR maps (`bike-textures-3d.ts`), `RoomEnvironment` IBL, `PCFShadowMap` `2048×2048`, grounded transparent `ShadowMaterial` (no opaque turntable disc), inertia-damped 360° drag rotation, and optional drop-in `.glb` model support (`src/render/bike-gltf-loader.ts` + `public/assets/models/manifest.json`).
- **10 Portrait `9:16` Landmark Backdrops (`720×1280`):** Hanoi (Hoan Kiem Lake), Da Nang (Dragon Bridge), Hue (Meridian Gate), Nha Trang (Hon Noi Bay), Ho Chi Minh City (Landmark 81 & Ba Son Bridge), Phu Quoc (beach & wooden pier), Hoi An, Sa Pa, Ha Long, and Can Tho blended into perspective stone promenade / teakwood boardwalk foregrounds.
- **HiDPI 60fps Canvas 2D Board & PBR Assets:** `1024×512` RGBA spritesheet (`vehicles.png`), contact AO shadows, metallic Dock/Reserve trays, 2-second **`BIKE MATCH!`** fireworks celebration, looping video Tutorial (`Basics` / `Rules` / `Boosters` / `Obstacles`), and Web Audio API SFX + BGM tracks.

### Backend, Social & CI/CD
- **Hybrid Local-First + Supabase PostgreSQL:** Migrations `001..004` (FK indexes, cached `(select auth.uid())` RLS, Realtime quick-chat, atomic `donate_clan_heart`, `get_streak_rivals` & leaderboard RPCs), automatic Anonymous Guest JWT auth + **Google OAuth** linking (name/avatar sync and save recovery on `identity_already_exists`), `Customize Profile` dialog, XSS-escaped social templates, and hardened Edge Functions (`verify-win`, `verify-receipt`) with separate `authClient` vs `adminClient`.
- **Social & Economy:** Shop, Realtime Leaderboard, live Rider Teams (Create Clan, Heart Request/Donate, Weekend Clan Chest, Safe Quick-Chat), Streak Race, Settings with synced Browser Notifications, Remote CDN levels (`VITE_REMOTE_LEVELS_URL`), Rewarded Ads / IAP web adapters, and `capacitor.config.json`.
- **Automation:** Vitest unit suite (`src/core/`), Node test suite (`tests/backend/`), Playwright E2E (`tests/e2e/`), live production monitor (`scripts/check-live-web.mjs`), and 6 GitHub Actions workflows (`ci.yml`, `deploy.yml`, `web-progress-check.yml`, `auto-issue-fix-bot.yml`, `auto-pr.yml`, `supabase-deploy.yml`).

---

## 10-Level Progression (`npm run solve`)

```mermaid
xychart-beta
    title "Random Win Rate Curve Across Levels 1-10 (%)"
    x-axis ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10"]
    y-axis "Win Rate (%)" 0 --> 100
    bar [100.0, 49.2, 31.0, 11.2, 4.0, 0.2, 1.0, 0.0, 0.0, 0.0]
```

| Level | Landmark & Introduced Mechanic | Grid | `minMoves` | Peak Dock | Random Win Rate | Solver States |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Level 1** | Hanoi (Hoan Kiem Lake) — Exit & Match-3 (safe 3-color intro) | `4×4` | 9 | `3/7` | **100.0%** | 67 |
| **Level 2** | Da Nang (Dragon Bridge) — Center traffic island | `5×5` | 15 | `2/7` | **49.2%** | 175 |
| **Level 3** | Hue (Meridian Gate) — Zigzag road barriers | `5×5` | 18 | `5/7` | **31.0%** | 132 |
| **Level 4** | Nha Trang — Coastal garage tunnel | `5×5` | 18 | `3/7` | **11.2%** | 187 |
| **Level 5** | Ho Chi Minh City — Key-locked garage | `5×6` | 24 | `4/7` | **4.0%** | 221 |
| **Level 6** | Phu Quoc — Dual tunnels & key gate | `6×5` | 27 | `5/7` | **0.2%** | 397 |
| **Level 7** | Hoi An — Multi-key colored locks (Gold & Cyan) | `6×5` | 24 | `4/7` | **1.0%** | 407 |
| **Level 8** | Sa Pa — Alternating traffic signals (`period: 2`) | `6×6` | 27 | `5/7` | **0.0%** | 628 |
| **Level 9** | Ha Long — Mystery tarp bikes & Ruby lock | `6×6` | 27 | `4/7` | **0.0%** | 548 |
| **Level 10** | Can Tho — 2-cell Cargo haulers + Signals + Multi-key finale | `6×6` | 27 | `3/7` | **0.0%** | 583 |

> Level 1 uses only 3 colors, so by the pigeonhole principle at most `3 × 2 = 6 < 7` bikes can occupy the dock simultaneously—letting new players learn the rules naturally. All 10 levels pass `SOLVABLE`, Undo immutability (1,000 random moves), and Booster color-triplet invariants (300 states).

---

## Directory Structure

- `src/core/` — Pure TypeScript game logic (`types.ts`, `engine.ts`, `solver.ts`), zero DOM/Canvas imports.
- `src/state/` — Persistent `PlayerProfile`, booster pricing, 30-minute heart regen, scooter collection.
- `src/io/` — JSON level loader (`levels.ts` with optional remote CDN fallback) and notifications (`notifications.ts`).
- `src/audio/` — Web Audio API SFX & per-screen BGM router (`sfx.ts`).
- `src/render/` — Canvas 2D (`game-view.ts`, `theme-backdrop.ts`, `spritesheet.ts`) and Three.js 3D (`bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`).
- `src/services/` — Hybrid Supabase client (`backend-client.ts`) and monetization adapters (`monetization.ts`).
- `src/ui/` — Icons, design tokens, tab-swipe navigation, and per-screen controllers (`ui/screens/*.ts`).
- `src/solver/` — Headless CLI solver (`solve.ts`).
- `public/levels/` — Single source of truth for level JSON files (`manifest.json`, `level-*.json`).

---

## Local Development & Verification

```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server at http://localhost:5173
npm run build        # Type-check (tsc) and build production bundle to dist/
npm run solve        # Verify all levels + Undo & Booster invariants
npm run test:unit      # Run Vitest core unit tests (23/23 PASS)
npm run test:backend   # Run backend, IAP, Supabase 001..009 & OWASP RBAC tests (21/21 PASS)
npm run test:e2e:admin # Run Playwright Ops Console RBAC, Audit & Editor E2E (5/5 PASS)
npm run test:e2e       # Run Playwright game E2E tests on Chromium (4/4 PASS)
npm run validate:glb   # Validate drop-in .glb models in public/assets/models/
npm run cap:sync       # Build web bundle and sync Capacitor android/ + ios/
npm run cap:android    # Build and sync Android project (see docs/MOBILE_RELEASE.md)
npm run check:web      # Verify live Vercel + GitHub Pages health, win flow & mobile HUD
```

---

## Future Roadmap

See [docs/ROADMAP.md](./docs/ROADMAP.md) for upcoming plans (levels 11–25+, native Android/iOS builds via Capacitor, production AdMob & Google Play / App Store Billing SDK integration).

---

## Asset Provenance
- **3D Models & Canvas 2D Graphics:** Authored in-house with Three.js (`src/render/bike-geometry-3d.ts`, `bike-models-3d.ts`, `bike-textures-3d.ts`), Canvas 2D (`src/render/game-view.ts`, `src/render/theme-backdrop.ts`), PBR spritesheet (`public/assets/spritesheet/vehicles.png` + `asset-manifest.json`), and internal SVGs (`public/assets/`).
- **Vietnamese Landmark Backdrops (`src/assets/bg-*.webp` & portrait `bg-*-portrait.webp` `720×1280`):**
  - *Hanoi, Da Nang, Hue, Nha Trang, Ho Chi Minh City, Phu Quoc:* Painterly morning illustrations (`image-generator`), seamlessly blended into `9:16` portrait backdrops (`720×1280`).
  - *Horizontal 2-Cell Cargo Sprites (`vehicles.png#bike-2h-*`):* Bespoke right-facing side-profile Cargo Cub render (`image-generator`), hole-aware spoke cutout, and HSV lacquer recolor into all 6 colors.
  - *Hoi An:* Supanut Arunoprayote (`CC BY 4.0`, Wikimedia Commons `File:Hoi An (I).jpg`), painterly smoothing, morning grade, and `9:16` portrait extension.
  - *Sa Pa:* Ekrem Canli (`CC BY-SA 3.0`, Wikimedia Commons `File:Sa Pa Rice Terrace II.jpg`), painterly smoothing, morning grade, and `9:16` portrait extension.
  - *Ha Long Bay:* Syced (`CC0`, Wikimedia Commons `File:Halong Bay tourism in 2003 August.jpg`), painterly smoothing, morning grade, and `9:16` portrait extension.
  - *Can Tho (Mekong Delta):* Brian Snelson (`CC BY 2.0`, Wikimedia Commons `File:Boatman in the Mekong Delta - Flickr - exfordy.jpg`), painterly smoothing, morning grade, and `9:16` portrait wood terrace extension.
- **Loading Screen Artwork (`src/assets/splash-bg.jpg`):** Original project artwork (third-party decals/logos removed).
- **Audio:** Procedural SFX via Web Audio API (`src/audio/sfx.ts`) and background tracks in `src/assets/audio/` (`home.mp3`, `gameplay.mp3`).
