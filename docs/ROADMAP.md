# Development Roadmap (`ROADMAP`)

> Completed milestones and prioritized backlog of everything **not yet finished** in **Bike Match – Traffic Puzzle** (updated `2026-12-30` after Ops Console RBAC, Visual Level Editor, Level Analytics v2, and render module splits).

---

## Completed Milestones Summary

- [x] **Core Engine & 35 Data-Driven Levels (`src/core/`, `public/levels/`):** Pure TS 4-way BFS pathfinding, 7-slot match-3 dock, repeatable 8th slot, 4 boosters (*Undo, Shuffle, Park 3, Magnet*), 3 hearts, 3-minute timer, 4 advanced mechanics (**Multi-Key Colored Locks**, **Traffic Signals**, **Mystery Tarps**, **2-Cell Cargo BFS**) across *Hanoi → Ho Chi Minh City → Grand Tour III (L31–35)*, 1–3 star ratings, **EN / VI i18n**, **7-day Login & Daily Quests**, and **Daily Challenge** (UTC date-seeded puzzle, Share summary, best-score `UPDATE`). (`npm run solve`: **35/35 `SOLVABLE`**, Undo 1,000 + Booster 300 **PASS**).
- [x] **Visuals, 3D Showroom, PWA & Audio:** Interactive 360° lazy-loaded Three.js r187 showroom (6 sculpted bikes exported to **real binary glTF 2.0 `bike-*.glb` models** validated by `npm run validate:glb` and loaded via `GLTFLoader` with **6/6 PASS**), PBR `vehicles.png` (`1024×1024` RGBA with dedicated horizontal 2-cell Cargo `bike-2h-*` sprites), **`15/16` bespoke painterly AI vistas** (incl. upgraded **Cat Ba**, **Phong Nha**, and **Con Dao**, `2026-12-30`), **PWA manifest + security-scoped Service Worker (`public/sw.js`)**, and `-18 LUFS` MP3 BGM (**`9.48 MB → 2.43 MB`, -75%**).
- [x] **Ops Console, RBAC & Level Tooling (`dashboard.html`, `src/dashboard/`):** Tarmac-graphite `#0f1012` / amber `#e8a331` design system (`IBM Plex Sans` + `IBM Plex Mono`), fail-closed **3-tier RBAC** (`viewer` / `operator` / `owner`) with isolated `sessionStorage`, strict CSP (no `unsafe-inline`/`unsafe-eval`), **`Cũ nhất`/`Mới nhất`** localized latency axis, **Security Audit Log** search & outcome/action filter chips, **Level Analytics v2** (`Clears`, `Drop-off %`, `Avg moves (Δ vs minMoves)`, `First-try %`, `Avg time`), and **`operator`/`owner` Visual Level Editor & Validator** (clickable `4×4`..`6×7` grid, synced JSON, in-browser `validateLevelSchema`/`solveLevel`/`estimateRandomWinRate`, Download JSON, **Publish to Supabase**).
- [x] **Backend & Security Hardening (LIVE on Supabase `llzkusczctwnraxnjiej`):** Migrations **`001..009`** applied live (`level_attempts` win/fail/abandon tracking + `get_level_funnel_v2()` locked to ops roles, `ops_user_roles`, `ops_audit_logs`, `guard_clan_member_privileges()`, `anon` revoked from ops tables/RPCs), hardened live Edge Functions **`health-check` v2**, **`publish-level` v2 (`verify_jwt: true`, `HTTP 401` unauth)**, **`verify-win` v6**, and **`verify-receipt` v5** (Stripe / Google Play v3 / App Store v1 adapters).
- [x] **Modularity, Tests & CI/CD:** All split render, controller, and dashboard modules `< 500` lines (`game-view.ts` `< 500`, `gameplay-controller.ts` `< 490`, `gameplay-hud.ts`, `gameplay-boosters.ts`, `level-editor.ts` `367`, `level-editor-model.ts` `162`, `src/dashboard/main.ts` `468`), `scripts/upload-levels-to-supabase.mjs` helper, `test:unit` (**23/23**), `test:backend` (**21/21**), `test:e2e:admin` (**5/5**), `test:e2e` (**4/4**), `validate:glb` (**PASS**), 5-viewport playtest (**11/11**), `check:web`, and auto-issue/PR bots.

---

## Remaining Work (Not Yet Done)

### Priority 1 — Live Ops Secrets & Remote Pack Sync (User Action)
- [ ] **Set `OPS_CRON_SECRET` (`>= 24` chars)** in both Supabase Edge Function secrets and GitHub Actions Secrets so `Ops 24/7 Heartbeat` turns green.
- [ ] **Sync Levels 26–30 to Supabase `levels` Storage Bucket:** Live audit (`2026-12-30`) confirmed `levels_bucket` already returns **`200 OK`** with **26 files** (`level-1.json`..`level-25.json` + `manifest.json`). Run `scripts/upload-levels-to-supabase.mjs` to upload `level-26.json`..`level-30.json` and the updated 30-level `manifest.json`.
- [ ] **Enable HaveIBeenPwned Leaked Password Protection** in Supabase Auth Dashboard (`Security → Attack Protection`, confirmed `WARN` by `get_advisors`).
- [ ] **GitHub Secrets & Auto-PR Toggle:** Confirm `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` and enable *Settings → Actions → General → Allow GitHub Actions to create and approve pull requests*.
- [ ] **Configure Live IAP Provider Keys** (`STRIPE_SECRET_KEY`, `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, or `APP_STORE_PRIVATE_KEY`) in Supabase Edge Function secrets for live receipt verification, plus optional Discord/Telegram failure alert webhooks.

### Priority 2 — Optional Art & 3D Enhancements
- [ ] **Bespoke AI Regeneration for 1 Remaining Derived Backdrop (Blocked `HTTP 503`):** *Con Dao* was upgraded to a bespoke AI vista in `v1.1.0` (`15/16` bespoke); only *Quy Nhon* still returned `HTTP 503 Unavailable` (`gemini-nano-banana-3` no capacity) so its distinct painterly graded variant stays active until capacity recovers.
- [x] **6 Real Binary glTF 2.0 `.glb` Showroom Models (`v1.1.0`):** Exported all 6 sculpted in-house Three.js models (`public/assets/models/bike-*.glb`, `737–1,058 KB`, `14.3k–21.6k` tris), registered in `manifest.json`, validated by `npm run validate:glb`, and visually verified via `GLTFLoader` (**6/6 PASS**). Ready for optional future Blender sculpting.

### Completed in `v1.0.0` — Mobile Packaging & Store Compliance (`2026-12-30`)
- [x] **Capacitor Android & iOS Projects:** Scaffolded `android/` (`compileSdk 34`, `versionName "1.0.0"`, `allowBackup="false"`, `POST_NOTIFICATIONS`, deep-link `com.bikematch.trafficpuzzle://auth`, verified local Debug APK `11.48 MB`) and `ios/` (`MARKETING_VERSION = 1.0.0`, `CFBundleURLTypes`, `ITSAppUsesNonExemptEncryption = false`) with `@capacitor/local-notifications@6.1.3`.
- [x] **Mobile Icons, Store Pages & Cloud CI:** Generated PWA/Android/iOS icons via `scripts/generate-mobile-icons.mjs` (including `ic_stat_bike.png` and `1024×1024` AppIcon), added static `public/privacy.html` & `public/terms.html`, `.github/workflows/mobile-build.yml`, and `docs/MOBILE_RELEASE.md`.
- [x] **Codebase Modularity (`v0.6.1`):** All non-`main.ts` modules in `src/` strictly `<= 500` lines (`main.ts` `534` lines); all 6 sculpted 3D bikes verified **8/8 PASS**.

### Future Optional Extensions (Post-`v1.0.0`)
- [ ] **Production Ad & Billing SDKs:** Replace the simulated 1.7s web Rewarded Ad modal (`src/services/monetization.ts`) with `@capacitor-community/admob`, and integrate `@revenuecat/purchases-capacitor` (or native Google Play Billing / Apple StoreKit 2) and Stripe Checkout for Web.
- [ ] **Signed Store Submissions & Crash Reporting:** Sign `.aab` / `.ipa` with private developer certificates, add GDPR/ATT consent prompt, and integrate Sentry.
