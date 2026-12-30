# Changelog

All notable releases of **Bike Match – Traffic Puzzle** follow [Semantic Versioning](https://semver.org/) and are marked with annotated Git tags (`vX.Y.Z`).

---

## [v1.1.0] — 2026-12-30 (Content & 3D Asset Expansion)
### Added
- **5 Bespoke Levels 31–35 (`Grand Tour III`, `35/35 SOLVABLE`)**:
  - `level-31.json` (*Hoi An Lantern Crossroad*, twin opposing left/right locked garages, `minMoves=27`, `0.2%` random win rate)
  - `level-32.json` (*Sa Pa Cloud Ridge Pass*, triple alternating traffic signals, `minMoves=30`, `0.6%`)
  - `level-33.json` (*Ha Long Three-Key Karst Maze*, Gold/Cyan/Ruby triple-lock vault, `minMoves=33`, `0.0%`)
  - `level-34.json` (*Can Tho Floating Cargo Bridge*, 6 interlocking 2-cell Cargo haulers, `minMoves=30`, `0.0%`)
  - `level-35.json` (*Ho Chi Minh City Skyline Finale III*, diamond obstacle grid + all 4 mechanics, 36 bikes, `minMoves=36`, `0.0%`)
  - Updated `public/levels/manifest.json`, `public/dashboard-metrics.json` (`35/35`), and `src/dashboard/i18n.ts` (`35` / `Grand tour 11–35`).
- **6 Real Binary glTF 2.0 Showroom Models (`public/assets/models/bike-*.glb`)**:
  - Exported all 6 sculpted in-house Three.js bikes (`blue` `965 KB`, `red` `797 KB`, `green` `737 KB`, `yellow` `834 KB`, `purple` `906 KB`, `orange` `1,058 KB`; `14.3k–21.6k` tris each) via `GLTFExporter`, registered in `manifest.json`, validated by `npm run validate:glb`, and visually verified via `GLTFLoader` (**6/6 PASS**, `HTTP 200`, `0` errors).
- **Con Dao Bespoke Painterly AI Vista (`15/16` bespoke)**:
  - Replaced graded variant with bespoke *Con Dao* golden-morning archipelago backdrop (`src/assets/bg-condao-portrait.webp` `720×1280` reframed with sandstone terrace grounding, `src/assets/bg-condao.webp` `1200×800`). *Quy Nhon* stayed on its distinct painterly variant because `gemini-nano-banana-3` returned `HTTP 503`.
- **Android / iOS Version Bump:** `versionCode 2` / `versionName "1.1.0"` (`dist-mobile/BikeMatch-TrafficPuzzle-v1.1.0-debug.apk`, **`13.92 MB`**) and iOS `MARKETING_VERSION = 1.1.0`.

---

## [v1.0.0] — 2026-12-30 (Final Release & Mobile Packaging)
### Added
- **Capacitor v6 Mobile Packaging (`com.bikematch.trafficpuzzle`)**:
  - Installed `@capacitor/core@6`, `@capacitor/android@6`, `@capacitor/ios@6`, `@capacitor/local-notifications@6`, and `@capacitor/cli@6`.
  - Scaffolded native **`android/`** (Java 17 / `compileSdk 34`, `versionName "1.0.0"`, `allowBackup="false"`, `POST_NOTIFICATIONS`, deep-link `com.bikematch.trafficpuzzle://auth`, midnight-slate `#0F172A` adaptive icon background) and **`ios/`** (`MARKETING_VERSION = 1.0.0`, `CFBundleURLTypes` deep-link, `ITSAppUsesNonExemptEncryption = false`).
  - Added npm scripts `cap:sync`, `cap:android`, and `cap:ios`.
  - Generated full mobile icon set via `scripts/generate-mobile-icons.mjs` (PWA `192×192`, `512×512`, `180×180` Apple touch icon, Android `mdpi`..`xxxhdpi` launcher/round/foreground icons, monochrome `ic_stat_bike.png`, and iOS `1024×1024` opaque App Store icon).
  - Verified local Android Debug APK compilation: `dist-mobile/BikeMatch-TrafficPuzzle-v1.0.0-debug.apk` (`11.48 MB`, gitignored).
- **Store Compliance & Cloud Mobile CI**:
  - Added static `public/privacy.html` and `public/terms.html` pages.
  - Added `.github/workflows/mobile-build.yml` (cloud Android Debug APK on `ubuntu-latest` + unsigned iOS Simulator archive on `macos-latest` triggered by `v*` tags or manual dispatch) and `docs/MOBILE_RELEASE.md`.
- **Final Release Verification (`v1.0.0`)**:
  - `npm run build` (`1.46s`), `npm run solve` (`30/30 SOLVABLE`, Undo `1,000` + Booster `300`), `npm run test:unit` (`23/23`), `npm run test:backend` (`21/21`), `npm run validate:glb` (`PASS`), `npm run test:e2e` (`4/4`), `gradlew.bat assembleDebug` (`BUILD SUCCESSFUL`).

---

## [v0.6.1] — 2026-12-30
### Fixed
- **Full 6-Bike 3D Geometry Audit & Shadow Polish (`713cee2`)**:
  - Added endpoint-anchored `makeStrut()` helper in `src/render/bike-parts-3d.ts`.
  - Fixed **Bella Cargo (`purple`)**: flared sculpted neck collar (no floating sky gap or pinch), flush brown saddle on extended rear tub + seat pan, sculpted rounded CVT housing with brushed-alu caps, lowered cargo rack with **4 anchored chrome struts**, side grab-rails, lower trim, side + rear clasps, and rear reflector.
  - Fixed **Veloce 155 (`red`)**: lowered floating handlebar/DRL mask onto solid red neck shroud, added swept side fairings, dark inner shield, and gunmetal belly pan.
  - Fixed **Apex ZX-10 (`green`)**: replaced flat protruding black fairing box with flush angled intake louvers, replaced noisy carbon belly cylinder with satin gunmetal pan, and sharpened nose + ram-air scoop.
  - Polished **Torino Cafe (`orange`)** (straight triangulated red trellis frame, scaled engine bay, head tube + headlight brackets), **Aero Glide 160 (`yellow`)** (widened neck shroud, raked tapered visor, nose grille), **Metro Cub 99 (`blue`)** (softened legshield wings), and softened overhead directional ground shadow (`opacity: 0.34`, `radius: 5.5`).
- **Landscape `844×390` Border Clearance**: Increased compact `boardMarginTop` (`16 → 19`) in `src/render/game-view.ts` so the outer silver board border sits with breathing room below the top edge.

### Refactored
- Split every remaining module above the 500-line soft cap (with zero behavior changes and 100% preserved exports):
  - `src/services/clans-api.ts` (`866` → thin barrel) + `leaderboard-api.ts`, `clan-directory-api.ts`, `clan-hearts-api.ts`, `clan-chat-api.ts`.
  - `src/main.ts` (`699` → `534`, well under `< 600` target) + `src/ui/controllers/home-view-controller.ts`.
  - `src/render/home-bike-3d.ts` (`548` → `< 400`) + `src/render/bike-materials-3d.ts`.
  - `src/ui/tutorial-demos.ts` (`517` → `< 400`) + `src/ui/tutorial-draw.ts`.

---

## [v0.6.0] — 2026-12-30 (`9d2e201` + release tag commit)
### Added
- **Levels 26–30 (`30/30 SOLVABLE`)**: *Quy Nhon, Cat Ba, Con Dao, Phong Nha, Hanoi Encore* with mirrored geometry and color remapping, plus dynamic 30-level Ops Console charts.
- **Level Analytics v2 & Visual Level Editor**: Migration `009_level_attempts_and_publish.sql` (`level_attempts`, `get_level_funnel_v2()`), live Edge Function `publish-level` v2 (`verify_jwt: true`, `HTTP 401` unauth), Audit Log search/filter chips, and RBAC-gated clickable level editor (`operator`/`owner` only) with in-browser solver & publish.
- **PWA Offline Support**: Security-scoped Service Worker (`public/sw.js`) and updated `public/manifest.webmanifest` (strictly bypasses `/dashboard.html` and cross-origin APIs).
- **2 Bespoke Painterly AI Vistas (`14/16`)**: Upgraded *Cat Ba* and *Phong Nha* (`720×1280` portrait + `1200×800` landscape WebP).
- **GLB Validator & P1 Helper**: `npm run validate:glb` (`scripts/validate-glb-models.mjs`) and `scripts/upload-levels-to-supabase.mjs`.
- **Admin RBAC E2E Suite**: `playwright.admin.config.ts` and `tests/e2e/dashboard-rbac.spec.ts` (`5/5 PASS`).
- **Version Badges & SemVer Tagging**: Single-source `__APP_VERSION__` + `__GIT_SHA__` injected by Vite into both Game Settings and Ops Console footer.

### Fixed
- Two-axis `/code-review` fixes: propagated `trayPad` across `BoardMetrics`, continuous height-budgeted `computeMetrics()` eliminating board–dock overlap, cell-scaled key/padlock/signal/garage badges, mobile landscape `844×390` squash, `1024×600` Home CTA clipping, `375×667` iPhone SE caption/button clipping, wider mobile `#gameplay-level-display`, disabled dashboard auth states, and grounded 3D *Metro Cub 99* shadow/patio framing.
- Split `gameplay-controller.ts` (`476`), `level-editor.ts` (`367`), `game-view.ts` (`< 500`), `bike-models-3d.ts`, `bike-geometry-3d.ts`, and `src/dashboard/main.ts` below the 500-line soft cap.

---

## [v0.5.0] — 2026-12-30 (`6fa12d3`)
### Added
- Redesigned **24/7 Operations Console** (`/dashboard.html`) with tarmac-graphite `#0f1012` & amber `#e8a331` design system, `IBM Plex Sans` + `IBM Plex Mono`, 20-tick uptime tape, gridded SVG latency plot, and interactive solver curve.
- **OWASP Top 10:2025 Security Hardening & 3-Tier RBAC**: Migration `008_rbac_and_security_hardening.sql` (`ops_user_roles`, `ops_audit_logs`, `guard_clan_member_privileges()`, `anon` revoked), hardened `health-check` v2 / `verify-win` v6 / `verify-receipt` v5, isolated `sessionStorage`, strict CSP (`no-store` on `/dashboard.html`), and stabilized SVG tooltip hover & mobile admin header.

---

## [v0.4.0] — 2026-12-29 (`154a17f`)
### Added
- Expanded to **25 data-driven levels** (*Grand Tour*), UTC **Daily Challenge** (with Share summary and best-score `UPDATE`), **1–3 star ratings**, **7-day Login & Daily Quests**, **EN / VI i18n**, dedicated horizontal 2-cell Cargo sprites (`bike-2h-*`), **12/16 bespoke painterly AI vistas**, compressed `-18 LUFS` MP3 audio (`-75%`), lazy-loaded Three.js chunk, and WCAG/SFX polish.

---

## [v0.3.0] — 2026-12-28 (`1bdd7a8`)
### Added
- P0/P1 backend & XSS hardening, 4 advanced puzzle mechanics (*Multi-Key Colored Locks, Traffic Signals, Mystery Tarps, 2-Cell Cargo BFS*), 10 Vietnamese cities, live `check:web` monitor, auto-issue/PR GitHub bot, and docs/mockups/metrics suite.

---

## [v0.2.0] — 2026-12-28 (`472d32c`)
### Added
- PBR spritesheet asset pack (`vehicles.png`), `9:16` portrait Vietnamese landmark backdrops, sculpted Three.js r187 3D showroom with `RoomEnvironment` IBL & inertia-damped 360° drag rotation, and personal-project docs alignment.

---

## [v0.1.0] — 2026-12-18 (`fdf214f`)
### Added
- Initial playable MVP: pure TypeScript 4-way BFS pathfinding & 7-slot match-3 dock engine, 6 levels, CLI solver (`npm run solve`), Supabase backend (`001..003`), Vitest unit tests, Playwright E2E main flow, and GitHub Actions CI.
