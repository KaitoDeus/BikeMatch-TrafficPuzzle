# Bike Match – Traffic Puzzle

> An independent personal project (**Personal Project**) — a traffic-unblock and 7-slot match-3 dock puzzle game set across iconic Vietnamese landmarks, featuring JSON-driven levels decoupled from game code, an interactive 360° **Three.js** 3D motorbike showroom, a hybrid **Supabase** backend, and an automated CLI solvability checker (`npm run solve`).

- **Live Demo (Vercel — Primary):** https://bikematch-trafficpuzzle.vercel.app/
- **Live Demo (GitHub Pages — Mirror):** https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/
- **Source Code (GitHub):** https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle
- **Docs:** [ROADMAP.md](./ROADMAP.md) · [HISTORY.md](./HISTORY.md) · [AI_LOG.md](./AI_LOG.md) · [AI_SKILLS.md](./AI_SKILLS.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [License (MIT)](./LICENSE)

---

## Product Overview

**Bike Match – Traffic Puzzle** blends two crisp puzzle mechanics: **4-way BFS pathfinding unblock (Traffic Unblock)** and a **7-slot Match-3 collection dock**. All core rules live in pure TypeScript under `src/core/` (zero DOM, Canvas, or Three.js dependencies), shared identically by the browser app, unit tests, and the Node.js CLI solver.

---

## Key Features

### Gameplay & Progression
- **Rule-accurate core loop & `% 3 === 0` color invariant:** Full win/loss states (`dock_full`, 3-minute `timeout`, 3-heart `out_of_hearts`), 4-way BFS exit routing around obstacles, fixed barriers (`obstacles`), sequential garage spawners (`garages`), and **Key-Locked Garages (`hasKey` / `lockedByKey`)**.
- **Repeatable 8th Dock Slot:** Unlock an extra temporary slot using Coins when the 7-slot dock fills up (auto-collapses back to 7 after one bike selection).
- **4 Working Boosters:** *Undo*, *Shuffle*, *Park 3* (3-slot reserve row), and *Magnet* (collects a color triplet, unlocks locked garages if a key-bearing bike is pulled, and locks Undo for fairness).
- **100% Data-Driven Levels:** 6 levels (`level-1.json` .. `level-6.json`) indexed by `public/levels/manifest.json`. Adding a new level requires only a new JSON file and a manifest entry. *Vietnam Journey* locks and unlocks levels sequentially with player progression.

### Visuals, 3D Showroom & Audio
- **Interactive 360° Three.js r187 Showcase (`#home-3d-canvas`):** 6 fictional motorbike models (*Metro Cub 99, Aero Glide 160, Veloce 155, Apex ZX-10, Torino Cafe, Bella Cargo*) sculpted with interpolated 3D lofted shells (`makeLoftedShell`), `LatheGeometry` tires, wire and Y-spoke rims, cross-drilled rotors with calipers, `TubeGeometry` swept exhausts, helical coil-over shocks, procedural canvas PBR maps (`bike-textures-3d.ts`), `RoomEnvironment` IBL, `PCFShadowMap` `2048×2048`, grounded transparent `ShadowMaterial` (no opaque turntable disc), and inertia-damped 360° drag rotation.
- **6 Portrait `9:16` Landmark Backdrops (`720×1280`):** Hanoi (Hoan Kiem Lake), Da Nang (Dragon Bridge), Hue (Meridian Gate), Nha Trang (Hon Noi Bay), Ho Chi Minh City (Landmark 81 & Ba Son Bridge), and Phu Quoc (beach & wooden pier) blended into perspective stone promenade / teakwood boardwalk foregrounds.
- **HiDPI 60fps Canvas 2D Board & PBR Assets:** `1024×512` RGBA spritesheet (`vehicles.png`), contact AO shadows, metallic Dock/Reserve trays, 2-second **`BIKE MATCH!`** fireworks celebration, looping video Tutorial (`Basics` / `Rules` / `Boosters` / `Obstacles`), and Web Audio API SFX + BGM tracks.

### Backend, Social & CI/CD
- **Hybrid Local-First + Supabase PostgreSQL:** Migrations `001..003` (FK indexes, cached `(select auth.uid())` RLS, Realtime & leaderboard RPCs), automatic Anonymous Guest JWT auth + **Google OAuth** linking (name/avatar sync and save recovery on `identity_already_exists`), `Customize Profile` dialog, and CORS-enabled Edge Functions (`verify-win`, `verify-receipt`).
- **Social & Economy:** Shop, Realtime Leaderboard, live Rider Teams (Create Clan, Heart Request/Donate, Weekend Clan Chest, Safe Quick-Chat), Streak Race, Settings with synced Browser Notifications, Remote CDN levels (`VITE_REMOTE_LEVELS_URL`), Rewarded Ads / IAP web adapters, and `capacitor.config.json`.
- **Automation:** Vitest unit suite (`src/core/`), Node test suite (`tests/backend/`), Playwright E2E (`tests/e2e/`), and GitHub Actions workflows (`.github/workflows/ci.yml`, `deploy.yml`, `supabase-deploy.yml`).

---

## 6-Level Progression (`npm run solve`)

| Level | Landmark & Introduced Mechanic | Grid | `minMoves` | Peak Dock | Random Win Rate | Solver States |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Level 1** | Hanoi (Hoan Kiem Lake) — Exit & Match-3 (safe 3-color intro) | `4×4` | 9 | `3/7` | **100.0%** | 67 |
| **Level 2** | Da Nang (Dragon Bridge) — 7-slot dock management & center jam | `5×5` | 15 | `5/7` | **1.4%** | 307 |
| **Level 3** | Hue (Meridian Gate) — Fixed barrier obstacles | `5×5` | 18 | `5/7` | **0.4%** | 235 |
| **Level 4** | Nha Trang — Expanded routing & turns | `5×5` | 18 | `5/7` | **0.2%** | 212 |
| **Level 5** | Ho Chi Minh City — Sequential garages + Key lock | `5×6` | 24 | `4/7` | **4.0%** | 221 |
| **Level 6** | Phu Quoc (JSON-only) — Multi-garage coordination | `6×5` | 27 | `4/7` | **0.0%** | 633 |

> Level 1 uses only 3 colors, so by the pigeonhole principle at most `3 × 2 = 6 < 7` bikes can occupy the dock simultaneously—letting new players learn the rules naturally. All 6 levels pass `SOLVABLE`, Undo immutability (1,000 random moves), and Booster color-triplet invariants (300 states).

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
npm run test:unit    # Run Vitest core unit tests (8/8 PASS)
npm run test:backend # Run backend, IAP & Supabase schema tests (11/11 PASS)
npm run test:e2e     # Run Playwright E2E smoke test on Chromium
```

---

## Future Roadmap

See [ROADMAP.md](./ROADMAP.md) for upcoming plans (levels 7–25+, native Android/iOS builds via Capacitor, production AdMob & Google Play / App Store Billing SDK integration).

---

## Asset Provenance
- **3D Models & Canvas 2D Graphics:** Authored in-house with Three.js (`src/render/bike-geometry-3d.ts`, `bike-models-3d.ts`, `bike-textures-3d.ts`), Canvas 2D (`src/render/game-view.ts`, `src/render/theme-backdrop.ts`), PBR spritesheet (`public/assets/spritesheet/vehicles.png` + `asset-manifest.json`), and internal SVGs (`public/assets/`).
- **Vietnamese Landmark Backdrops (`src/assets/bg-*.webp` & portrait `bg-*-portrait.webp` `720×1280`):**
  - *Hanoi, Da Nang, Phu Quoc:* Painterly morning illustrations (`image-generator`), vertically extended to `9:16` with perspective ground terraces.
  - *Hue (Meridian Gate):* Esmée Winnubst (`CC BY 2.0`, Wikimedia Commons `File:4.4 Hue-4 (35792380034).jpg`), stylized morning grade and `9:16` portrait extension.
  - *Nha Trang (Hon Noi):* Minh Duc Ly (`Public domain`, Wikimedia Commons `File:Hòn Nội, Nha Trang Bay, Vietnam.jpg`), stylized morning grade and `9:16` portrait extension.
  - *Ho Chi Minh City (Saigon River & Ba Son Bridge):* Alexkom000 (`CC BY 4.0`, Wikimedia Commons `File:2024-11-16 Ho Chi Minh City 4.jpg`), cropped, sky-graded, and extended to `9:16` portrait.
- **Loading Screen Artwork (`src/assets/splash-bg.jpg`):** Original project artwork (third-party decals/logos removed).
- **Audio:** Procedural SFX via Web Audio API (`src/audio/sfx.ts`) and background tracks in `src/assets/audio/` (`home.mp3`, `gameplay.mp3`).
