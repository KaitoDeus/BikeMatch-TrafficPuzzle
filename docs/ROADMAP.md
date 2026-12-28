# Development Roadmap (`ROADMAP`)

> Completed milestones and prioritized backlog of everything **not yet finished** in **Bike Match – Traffic Puzzle** (audited against commit `ff0529a`, `2026-12-28`).

---

## Completed Milestones Summary

- [x] **Core Engine & 10 Data-Driven Levels (`src/core/`, `public/levels/`):** Pure TS 4-way BFS pathfinding, 7-slot match-3 dock, repeatable 8th slot, 4 boosters (*Undo, Shuffle, Park 3, Magnet*), 3 hearts, 3-minute timer, and 4 advanced mechanics (**Multi-Key Colored Locks**, **Traffic Signals**, **Mystery Tarps**, **2-Cell Cargo BFS**) across *Hanoi → Can Tho*. (`npm run solve`: **10/10 `SOLVABLE`**, Undo 1,000 + Booster 300 **PASS**).
- [x] **Visuals, 3D Showroom & Audio:** Interactive 360° Three.js r187 showroom (6 sculpted bikes, `RoomEnvironment`, transparent `ShadowMaterial`), optional `.glb` loader adapter (`src/render/bike-gltf-loader.ts`), PBR `vehicles.png` (`1024×512`), bespoke yellow *Aero Glide 160* & painterly *Hue*, 10 `9:16` portrait backdrops (`720×1280`), looping Tutorial, and Web Audio SFX/BGM.
- [x] **Backend & Security Hardening:** Hybrid local-first Supabase migrations `001..004` (FK indexes, cached `(select auth.uid())` RLS, Realtime quick-chat, atomic `donate_clan_heart`, `get_streak_rivals`), hardened Edge Functions (`verify-win`, `verify-receipt` split `authClient`/`adminClient`), XSS escaping (`escapeHtml`), Google OAuth linking.
- [x] **Modularity, Docs & CI/CD:** Slim `src/main.ts` (`607` lines), split `src/styles/*.css` & `src/services/*.ts`, `docs/` folder with live WebP mockups & `METRICS.md`, `test:unit` (`14/14`), `test:backend` (`12/12`), `test:e2e` (`1/1`), live `check:web` monitor (`Web Progress Check` **PASS** on Vercel & GitHub Pages), and upgraded `auto-issue-fix-bot.yml`.

---

## Remaining Work (Not Yet Done)

### Priority 1 — Ops, Live Backend & Production Hardening
- [ ] **Fix `Supabase Backend CI/CD` Remote Deploy Failure:**
  - Inspect the failed *Push DB Migrations & Deploy Edge Functions* step log in GitHub Actions (failed on `ff368de` and `6344312`).
  - Confirm repository secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, and `SUPABASE_DB_PASSWORD` are configured and valid.
  - Apply migrations `001..004` (including `004_social_realtime.sql`) and deploy `verify-win` + `verify-receipt` to the live Supabase project.
- [ ] **Fix Vercel `VITE_REMOTE_LEVELS_URL` Bucket (Eliminate Initial HTTP `400`):**
  - Currently `src/io/levels.ts` circuit-breaks after 1 failed probe (`2.5s` timeout), but Vercel still points at an empty/inaccessible `levels` Storage bucket.
  - Either create the public Supabase Storage bucket `levels` and upload `public/levels/manifest.json` + `level-1..10.json`, **or** remove `VITE_REMOTE_LEVELS_URL` in Vercel env settings.
- [ ] **Verify GitHub Actions Auto-PR Permissions:**
  - Confirm *Settings → Actions → General → Workflow permissions* has **Read and write permissions** and **Allow GitHub Actions to create and approve pull requests** enabled so `auto-issue-fix-bot.yml` can open Fix/Draft PRs automatically.
- [ ] **Real Server-Side Receipt Verification & Strict Entitlements:**
  - Replace the `providerReady` placeholder in `supabase/functions/verify-receipt/index.ts` with real Google Play Developer API, Apple App Store Server API, and/or Stripe Webhook verification.
  - Update `src/services/monetization.ts` so production builds require server `verified: true` instead of falling back to granting IAP entitlements on network/server failure.

### Priority 2 — Gameplay, Content & Automated Test Coverage
- [ ] **Levels 11–25+ & Remote Level Packs:**
  - Author new Vietnamese landmark stages (e.g., *Da Lat, Ninh Binh, Quy Nhon, Cat Ba, Con Dao, Phong Nha*) combining Multi-Key Locks, Traffic Signals, Mystery Bikes, and 2-cell Cargo haulers.
  - Deliver new packs via Supabase Storage CDN (`VITE_REMOTE_LEVELS_URL`) without rebuilding the client app.
- [ ] **Daily Challenge Mode:**
  - Deterministic UTC date-seeded puzzle generator/selector, daily completion badge, shareable result snippet, and dedicated Daily leaderboard.
- [ ] **Expand Automated Test Suites:**
  - Add unit tests for `src/io/levels.ts` (remote timeout + circuit breaker + cache) and `src/ui/escape-html.ts` (`escapeHtml`, `sanitizeAvatarUrl`).
  - Expand Playwright E2E coverage beyond Level 1: test Levels 7–10 new mechanics, booster deduction guards, zero-heart Shop redirect, and `390×844` mobile top HUD assertion inside `npm run test:e2e`.
- [ ] **Module Soft-Cap Cleanup:**
  - Split `src/core/engine.ts` (`859` lines) and `src/render/game-view.ts` (`799` lines) into smaller focused helpers so every module stays comfortably under 500–700 lines.

### Priority 3 — Art, 3D, Audio & Performance Polish
- [ ] **Dedicated Horizontal 2-Cell Cargo Sprites (`bike-2cell-*`):**
  - Replace the `±90°`-rotated vertical sprite on horizontal Cargo bikes (e.g., `c3` in Level 10) with true side-profile horizontal sprites across all 6 colors inside `public/assets/spritesheet/vehicles.png` & `atlas.json`.
- [ ] **Cohesive Painterly AI Backdrop Refresh (Once `image-generator` Capacity Allows):**
  - Regenerate painterly sunlit morning versions of *Nha Trang, Ho Chi Minh City, Hoi An, Sa Pa, Ha Long,* and *Can Tho* to match *Hanoi / Da Nang / Hue / Phu Quoc* seamlessly.
  - Adjust *Can Tho* portrait vertical crop so the boatman sits clear of the `Streak Race` banner.
  - Clean the tiny faint rear-fairing badge artifact on `showcase-yellow.webp`.
- [ ] **Optional Custom `.glb` Showroom Motorcycles:**
  - Author/optimize Meshopt + WebP (≤1024px) `.glb` bikes under `public/assets/models/` and register them in `public/assets/models/manifest.json` (the `loadOptionalBikeGlb` hook is already integrated).
- [ ] **Audio Compression & Bundle Size Optimization:**
  - Re-encode `src/assets/audio/gameplay.mp3` (`7.28 MB`) and `home.mp3` (`2.43 MB`) into lighter streaming bitrates/OGG/WebM (biggest remaining load-time win — ~`9.7 MB` audio today).
  - Lazy-load `three-*.js` (`600.51 kB` raw / `149.45 kB` gz) via dynamic `import()` if needed to improve initial load / Lighthouse scores.
- [ ] **Minor UI Icon Polish:**
  - Refine the bottom-nav yellow trophy SVG icon (`src/ui/icons.ts`) where the top rim appears slightly flattened at mobile size.

### Priority 4 — Native Mobile Packaging, Monetization & Launch Readiness
- [ ] **Capacitor Android & iOS Builds:**
  - Initialize native `android/` and `ios/` projects (`npx cap add android`, `npx cap add ios`), configure app icons/splash screens, OAuth deep-link redirects, native local notifications for 30-minute heart regen, and CI signing/artifact workflows (APK/AAB & IPA).
- [ ] **Production Ad & Billing SDKs:**
  - Replace the simulated 1.7s web Rewarded Ad modal (`src/services/monetization.ts`) with `@capacitor-community/admob`.
  - Integrate `@revenuecat/purchases-capacitor` (or native Google Play Billing / Apple StoreKit 2) and Stripe Checkout for Web.
- [ ] **Store Compliance, Accessibility & Telemetry:**
  - Add Privacy Policy & Terms of Service pages, GDPR/ATT consent prompt, crash reporting (e.g., Sentry), anonymous level funnel analytics (win/loss/drop-off per level), WCAG keyboard/focus/ARIA audit, and EN/VI language toggle.
