# Changelog

All notable releases of **Bike Match – Traffic Puzzle** follow [Semantic Versioning](https://semver.org/) and are marked with annotated Git tags (`vX.Y.Z`).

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
