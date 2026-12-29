# Live Metrics & Verification Snapshot (`METRICS`)

> Verified real measurements captured directly from **Bike Match – Traffic Puzzle** builds, solver runs, test suites, and codebase scans (`2026-12-29`, P1–P3 update).

---

## 1. Live Production Health (`npm run check:web`)

| Production Target | HTTP | TTFB | Levels (Manifest / UI) | Level 1 Live Win | Mobile `390×844` HUD | Runtime Errors |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Vercel** (`bikematch-trafficpuzzle.vercel.app`) | `200` | `711 ms` | `10 / 10` | `PASS` | `PASS` (unclipped) | `0` |
| **GitHub Pages** (`kaitodeus.github.io/BikeMatch-TrafficPuzzle`) | `200` | `396 ms` | `10 / 10` | `PASS` | `PASS` (unclipped) | `0` |

- Total end-to-end live check runtime across both deployments: **`45,192 ms`** (`ok=true`).
- Automated monitor workflow: [`.github/workflows/web-progress-check.yml`](../.github/workflows/web-progress-check.yml) (runs post-deploy, every 6 hours, and via `workflow_dispatch`).

---

## 2. Automated Verification Suites

| Command | Scope | Latest Result | Duration |
| :--- | :--- | :---: | :---: |
| `npm run build` | `tsc` strict check + Vite production bundle | **PASS** (0 errors) | `1.20 s` |
| `npm run solve` | Schema, 25-level `SOLVABLE`, 1,000 Undo + 300 Booster invariants | **25/25 PASS** | `< 2 s` |
| `npm run test:unit` | Vitest core engine, solver, Phase 2 mechanics, `levels-io`, `escape-html`, `daily-challenge` | **20/20 PASS** | `1.57 s` |
| `npm run test:backend` | Node test runner: sync, IAP, Edge Functions, migrations `001..005` | **13/13 PASS** | `0.13 s` |
| `npm run test:e2e` | Playwright Chromium: main flow, Daily Challenge, zero-heart Shop, mobile HUD | **4/4 PASS** | `27.8 s` |
| `npm run check:web` | Live Vercel + GitHub Pages HTTP, assets, desktop win, mobile HUD (`2026-12-28`) | **PASS (`ok=true`)** | `45.2 s` |

---

## 3. Level Difficulty & Solver Metrics (`npm run solve`)

```mermaid
xychart-beta
    title "Random Win Rate Across Levels 1-10 (%)"
    x-axis ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10"]
    y-axis "Win Rate (%)" 0 --> 100
    bar [100.0, 49.2, 31.0, 11.2, 4.0, 0.2, 1.0, 0.0, 0.0, 0.0]
```

```mermaid
xychart-beta
    title "Heuristic Best-First Solver States Explored (L1-L10)"
    x-axis ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10"]
    y-axis "Visited States" 0 --> 700
    line [67, 175, 132, 187, 221, 397, 407, 628, 548, 583]
```

| Level | City & Mechanic | Grid | `minMoves` | Peak Dock | Random Win Rate | Solver States |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **L1** | Hanoi — Southbound Intro (3 colors) | `4×4` | `9` | `3/7` | `100.0%` | `67` |
| **L2** | Da Nang — Center Traffic Island | `5×5` | `15` | `2/7` | `49.2%` | `175` |
| **L3** | Hue — Zigzag Road Barriers | `5×5` | `18` | `5/7` | `31.0%` | `132` |
| **L4** | Nha Trang — Coastal Garage Tunnel | `5×5` | `18` | `3/7` | `11.2%` | `187` |
| **L5** | Ho Chi Minh City — Key-Locked Garage | `5×6` | `24` | `4/7` | `4.0%` | `221` |
| **L6** | Phu Quoc — Dual Tunnels & Key Gate | `6×5` | `27` | `5/7` | `0.2%` | `397` |
| **L7** | Hoi An — Multi-Key Colored Locks (Gold & Cyan) | `6×5` | `24` | `4/7` | `1.0%` | `407` |
| **L8** | Sa Pa — Alternating Traffic Signals (`period: 2`) | `6×6` | `27` | `5/7` | `0.0%` | `628` |
| **L9** | Ha Long — Mystery Tarps & Ruby Lock | `6×6` | `27` | `4/7` | `0.0%` | `548` |
| **L10** | Can Tho — 2-Cell Cargo + Signals + Multi-Key | `6×6` | `27` | `3/7` | `0.0%` | `583` |

---

## 4. Production Bundle Footprint (`vite build`)

| Artifact | Raw Size | Gzip Size | Notes |
| :--- | :---: | :---: | :--- |
| `dist/assets/three-*.js` | `600.51 kB` | `149.45 kB` | **Lazy-loaded** Three.js r187 + `GLTFLoader` + `RoomEnvironment` |
| `dist/assets/home-bike-3d-*.js` | `87.44 kB` | `26.86 kB` | **Lazy-loaded** 3D showroom chunk (`dynamic import`) |
| `dist/assets/index-*.js` | `177.38 kB` | `53.44 kB` | Initial app boot (`-32%` vs `262.45 kB` before code-split) |
| `dist/assets/index-*.css` | `57.64 kB` | `12.58 kB` | Tailwind CSS v4 + 10 modular stylesheets |
| `dist/index.html` | `29.29 kB` | `5.52 kB` | Thin HTML shell (`661` source lines) |
| `dist/assets/home-*.mp3` + `gameplay-*.mp3` | `2.43 MB` | — | Loudness-normalized `-18 LUFS` MP3s (`-75%` vs `9.7 MB` before) |
| `public/assets/spritesheet/vehicles.png` | `900.28 kB` | — | `1024×1024` RGBA atlas with `bike-2h-*` horizontal Cargo (`asset_report.py`: `"ok": true`) |
| `docs/mockups/*.webp` (6 captures) | `215 kB` | — | Real desktop & mobile screenshots for docs |

---

## 5. Codebase Modularity Metrics

| Directory / Key File | Files | Lines | Architecture Note |
| :--- | :---: | :---: | :--- |
| `src/core/` (`engine.ts`, `solver.ts`, `types.ts`) | `3` | `1,311` | Pure TypeScript, zero DOM/Canvas imports (`engine.ts`: `859`, `solver.ts`: `305`) |
| `src/render/` (`game-view.ts`, `home-bike-3d.ts`, …) | `12` | `4,742` | Canvas 2D + Three.js r187 (`game-view.ts`: `799`, `home-bike-3d.ts`: `548`) |
| `src/ui/` (`social.ts`, `clan-hub.ts`, controllers) | `20` | `3,850` | Modular screens & controllers (`social.ts`: `415`, `clan-hub.ts`: `179`) |
| `src/styles/` + `src/style.css` | `10 + 1` | `2,981 + 45` | Split CSS hub architecture |
| `src/services/` (`supabase-auth`, `cloud-save`, `clans-api`, …) | `5` | `1,385` | Hybrid local-first Supabase & monetization adapters |
| `src/state/`, `src/io/`, `src/audio/`, `src/solver/` | `5` | `1,068` | Profile regen, level cache/circuit-breaker, Web Audio, CLI solver |
| `src/main.ts` | `1` | `607` | Thin bootstrap coordinator (hard cap `1,000`) |
| `index.html` | `1` | `656` | Within `< 700` cap |
| **Total `src/` (`*.ts` + `*.css`)** | **`58`** | **`16,000`** | `46` TypeScript files + `12` CSS files |

---

## 6. CI/CD Workflows (`.github/workflows/`)

| Workflow | File | Triggers | Purpose |
| :--- | :--- | :--- | :--- |
| **CI** | `ci.yml` | `push` / `pull_request` on `main` | Unit, backend, solver, build, Playwright E2E, `dist-bundle` upload |
| **Deploy GitHub Pages** | `deploy.yml` | `push` on `main` / manual | Builds and publishes GitHub Pages mirror |
| **Web Progress Check** | `web-progress-check.yml` | After Pages deploy, cron `6h`, manual | Live Vercel + GH Pages HTTP, asset, L1 win & mobile HUD check |
| **Auto Issue & Auto-Fix Bot** | `auto-issue-fix-bot.yml` | `workflow_run` (`CI`, `Web Progress Check`, `Supabase Backend CI/CD`) | Deduplicated Issue + automatic Fix/Draft Investigation PR + auto-close on recovery |
| **Auto Pull Request Bot** | `auto-pr.yml` | `push` to non-`main` (ignores `fix/auto-issue-*`) | Opens PRs automatically for feature branches |
| **Supabase Backend CI/CD** | `supabase-deploy.yml` | Changes in `supabase/**`, `tests/backend/**`, `src/services/**` | Schema tests, build, CLI migrations & Edge Function deploy |
