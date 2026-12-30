# Live Metrics & Verification Snapshot (`METRICS`)

> Verified real measurements captured directly from **Bike Match – Traffic Puzzle** builds, solver runs, test suites, and codebase scans (`2026-12-30`, post-RBAC / Level Editor / Level Analytics v2 update).

---

## 1. Live Production Health & Security Probes

| Production Target | HTTP | Status / Verification | Notes |
| :--- | :---: | :---: | :--- |
| **Game (Vercel Primary)** (`bikematch-trafficpuzzle.vercel.app`) | `200` | `PASS` (`check:web`) | `0` console/page errors, strict headers |
| **Ops Console (Vercel)** (`/dashboard.html`) | `200` | `PASS` (`no-store`, strict CSP) | `owner` live sign-in confirmed; `X-Frame-Options: DENY` |
| **GitHub Pages Mirror** (`kaitodeus.github.io/BikeMatch-TrafficPuzzle`) | `200` | `PASS` (`check:web`) | `0` console/page errors |
| **Edge Function `health-check` v2** | `401` / `405` | `ACTIVE` (`verify_jwt: false`) | Constant-time `x-ops-cron-secret` or `operator`/`owner` JWT |
| **Edge Function `publish-level` v2** | `401` (unauth) | `ACTIVE` (`verify_jwt: true`) | `operator`/`owner` only, game schema parity, `ops_audit_logs` |
| **Supabase `levels` Storage Bucket** | `400` | Pending user upload | Upload `public/levels/*.json` or unset `VITE_REMOTE_LEVELS_URL` |

---

## 2. Automated Verification Suites

| Command | Scope | Latest Result | Duration |
| :--- | :--- | :---: | :---: |
| `npm run build` | `tsc` strict check + Vite production bundle (game + dashboard) | **PASS** (0 errors) | `1.73 s` |
| `npm run solve` | Schema, 25-level `SOLVABLE`, 1,000 Undo + 300 Booster invariants | **25/25 PASS** | `< 2 s` |
| `npm run validate:glb` | Drop-in `.glb` magic/budget validator (`public/assets/models/`) | **PASS** (`0` models) | `< 1 s` |
| `npm run test:unit` | Vitest core engine, solver, mechanics, `levels-io`, `escape-html`, `daily-challenge` | **23/23 PASS** (`7` files) | `1.94 s` |
| `npm run test:backend` | Node test runner: sync, IAP, Edge Functions, migrations **`001..009`**, OWASP RBAC | **21/21 PASS** (`3` suites) | `0.16 s` |
| `npm run test:e2e:admin` | Playwright Chromium: 5 RBAC states, XSS/`javascript:`, Audit filter, Level Editor, `390×844` | **5/5 PASS** | `6.6 s` |
| `npm run test:e2e` | Playwright Chromium: main flow, Daily Challenge, zero-heart Shop, L7–10, mobile HUD | **4/4 PASS** | `31.1 s` |

---

## 3. Level Difficulty & Solver Metrics (`npm run solve`)

```mermaid
xychart-beta
    title "Random Win Rate Across Levels 1-25 (%)"
    x-axis ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10", "L11", "L12", "L13", "L14", "L15", "L16", "L17", "L18", "L19", "L20", "L21", "L22", "L23", "L24", "L25"]
    y-axis "Win Rate (%)" 0 --> 100
    bar [100.0, 49.2, 31.0, 11.2, 4.0, 0.2, 1.0, 0.0, 0.0, 0.0, 4.2, 2.2, 1.2, 4.2, 0.6, 0.4, 0.4, 0.4, 0.4, 1.0, 0.0, 0.0, 0.2, 0.0, 0.0]
```

| Level | `minMoves` | Peak Dock | Random Win Rate | Solver States | Level | `minMoves` | Peak Dock | Random Win Rate | Solver States |
| :--- | :---: | :---: | :---: | :---: | :--- | :---: | :---: | :---: | :---: |
| **L1** | `9` | `3/7` | `100.0%` | `67` | **L14** | `24` | `3/7` | `4.2%` | `321` |
| **L2** | `15` | `2/7` | `49.2%` | `175` | **L15** | `27` | `3/7` | `0.6%` | `738` |
| **L3** | `18` | `5/7` | `31.0%` | `132` | **L16** | `27` | `4/7` | `0.4%` | `599` |
| **L4** | `18` | `3/7` | `11.2%` | `187` | **L17** | `27` | `4/7` | `0.4%` | `529` |
| **L5** | `24` | `4/7` | `4.0%` | `221` | **L18** | `30` | `3/7` | `0.4%` | `1,077` |
| **L6** | `27` | `5/7` | `0.2%` | `397` | **L19** | `30` | `4/7` | `0.4%` | `655` |
| **L7** | `24` | `4/7` | `1.0%` | `407` | **L20** | `30` | `3/7` | `1.0%` | `613` |
| **L8** | `27` | `5/7` | `0.0%` | `628` | **L21** | `33` | `3/7` | `0.0%` | `921` |
| **L9** | `27` | `4/7` | `0.0%` | `548` | **L22** | `33` | `4/7` | `0.0%` | `1,632` |
| **L10** | `27` | `3/7` | `0.0%` | `583` | **L23** | `33` | `4/7` | `0.2%` | `621` |
| **L11** | `24` | `4/7` | `4.2%` | `361` | **L24** | `36` | `3/7` | `0.0%` | `1,631` |
| **L12** | `24` | `3/7` | `2.2%` | `448` | **L25** | `36` | `2/7` | `0.0%` | `1,096` |
| **L13** | `24` | `3/7` | `1.2%` | `381` | | | | | |

---

## 4. Production Bundle Footprint (`vite build`)

| Artifact | Raw Size | Gzip Size | Notes |
| :--- | :---: | :---: | :--- |
| `dist/assets/three-*.js` | `600.51 kB` | `149.45 kB` | **Lazy-loaded** Three.js r187 + `GLTFLoader` + `RoomEnvironment` |
| `dist/assets/home-bike-3d-*.js` | `87.54 kB` | `26.88 kB` | **Lazy-loaded** 3D showroom chunk (`dynamic import`) |
| `dist/assets/main-*.js` | `192.42 kB` | `58.22 kB` | Main game app entry |
| `dist/assets/main-*.css` | `65.74 kB` | `13.93 kB` | Game UI modular CSS |
| `dist/assets/dashboard-*.js` | `83.20 kB` | `25.68 kB` | Ops Console + RBAC + Visual Level Editor + in-browser solver |
| `dist/assets/dashboard-*.css` | `27.70 kB` | `5.76 kB` | Tarmac-graphite & amber design system (no inline styles) |
| `dist/assets/engine-*.js` | `6.55 kB` | `2.80 kB` | Shared pure TS game engine chunk |
| `dist/index.html` / `dist/dashboard.html` | `31.05 kB` / `14.61 kB` | `5.80 kB` / `3.32 kB` | Thin HTML shells |
| `dist/assets/home-*.mp3` + `gameplay-*.mp3` | `2.43 MB` | — | `607.73 kB` + `1,820.21 kB` (`-75%` vs `9.48 MB` before) |

---

## 5. Codebase Modularity Metrics

| Area | Files / Key Splits | Lines | Soft Cap Status |
| :--- | :--- | :---: | :--- |
| **Total `src/` (`*.ts` + `*.css`)** | `68` TS + `17` CSS | `17,276 + 5,577` | Modularized |
| **3D Showroom splits** | `bike-loft-3d.ts` (`295`), `bike-parts-3d.ts` (`323`), `bike-models-classic-3d.ts` (`353`), `bike-models-sport-3d.ts` (`262`), `bike-geometry-3d.ts` (`19`), `bike-models-3d.ts` (`21`) | `< 360` each | All `< 500` |
| **Canvas 2D splits** | `game-view.ts` (`491`), `game-view-anim.ts` (`252`), `game-view-bikes.ts` (`205`) | `< 500` each | All `< 500` |
| **Ops Console splits** | `main.ts` (`458`), `i18n.ts` (`450`), `data-sources.ts` (`339`), `access-panel.ts` (`288`), `charts.ts` (`288`), `auth.ts` (`236`), `levels-view.ts` (`162`), `services-view.ts` (`110`), `icons.ts` (`105`), `ui-helpers.ts` (`83`), `level-editor.ts` (`~527`) | Mostly `< 500` | `main.ts` slim |

---

## 6. CI/CD Workflows (`.github/workflows/`)

| Workflow | File | Purpose |
| :--- | :--- | :--- |
| **CI** | `ci.yml` | Unit, backend, solver, build, Playwright E2E, `dist-bundle` upload |
| **Deploy GitHub Pages** | `deploy.yml` | Builds and publishes GitHub Pages mirror |
| **Web Progress Check** | `web-progress-check.yml` | Live Vercel + GH Pages HTTP, asset, L1 win & mobile HUD check |
| **Ops 24/7 Heartbeat** | `ops-heartbeat.yml` | Scheduled `health-check` probe via `x-ops-cron-secret: $OPS_CRON_SECRET` |
| **Auto Issue & Auto-Fix Bot** | `auto-issue-fix-bot.yml` | Deduplicated Issue + automatic PR on failure + auto-close on recovery |
| **Auto Pull Request Bot** | `auto-pr.yml` | Opens PRs automatically for feature branches |
| **Supabase Backend CI/CD** | `supabase-deploy.yml` | Schema tests, build, CLI migrations & Edge Function deploy (incl. `publish-level`) |
