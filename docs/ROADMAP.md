# Development Roadmap (`ROADMAP`)

> Completed milestones and prioritized backlog of everything **not yet finished** in **Bike Match – Traffic Puzzle** (updated `2026-12-29` after P1–P3 completion).

---

## Completed Milestones Summary

- [x] **Core Engine & 25 Data-Driven Levels (`src/core/`, `public/levels/`):** Pure TS 4-way BFS pathfinding, 7-slot match-3 dock, repeatable 8th slot, 4 boosters (*Undo, Shuffle, Park 3, Magnet*), 3 hearts, 3-minute timer, 4 advanced mechanics (**Multi-Key Colored Locks**, **Traffic Signals**, **Mystery Tarps**, **2-Cell Cargo BFS**) across *Hanoi → Ho Chi Minh City Grand Tour*, plus **Daily Challenge** (UTC date-seeded puzzle, streak tracking, live Daily leaderboard). (`npm run solve`: **25/25 `SOLVABLE`**, Undo 1,000 + Booster 300 **PASS**).
- [x] **Visuals, 3D Showroom & Audio:** Interactive 360° lazy-loaded Three.js r187 showroom (6 sculpted bikes, `RoomEnvironment`, transparent `ShadowMaterial` `0.42`), optional `.glb` loader adapter (`src/render/bike-gltf-loader.ts`), PBR `vehicles.png` (`1024×1024` RGBA with **dedicated horizontal 2-cell Cargo `bike-2h-*` sprites in all 6 colors**), cleaned yellow *Aero Glide 160*, painterly AI *Hue / Nha Trang / HCMC* + seamless cosine-feathered `9:16` portrait backdrops, refined mobile trophy SVG, looping Tutorial, and `-18 LUFS` loudness-normalized MP3 BGM (**`9.48 MB → 2.37 MB`, -75%**).
- [x] **Backend & Security Hardening (LIVE on Supabase `llzkusczctwnraxnjiej`):** Migrations `001..005` applied live (**12/12 tables RLS enabled**, `security_invoker` view with **0 advisor `ERROR`s**, public `levels` Storage bucket, `daily_challenge_scores` + `get_daily_leaderboard`), hardened live Edge Functions **`verify-win` v5** & **`verify-receipt` v4** (Stripe / Google Play v3 / App Store v1 adapters, strict client entitlement checks in `monetization.ts`), XSS escaping, and Google OAuth linking.
- [x] **Modularity, Docs & CI/CD:** Slim `src/core/engine.ts` (`477`), `src/core/engine-boosters.ts` (`406`), `src/render/game-view.ts` (`683`), `src/render/game-view-bikes.ts` (`205`), `src/main.ts` (`643`), `index.html` (`661`), `docs/` folder with live mockups & `METRICS.md`, `test:unit` (`20/20`), `test:backend` (`13/13`), `test:e2e` (`4/4`), live `check:web` monitor, and `auto-issue-fix-bot.yml`.

---

## Remaining Work (Not Yet Done)

### Priority 1 — Dashboard Secrets & Remote Pack Upload (User Action)
- [ ] **GitHub Secrets & Auto-PR Toggle:** Confirm `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` (note `supabase migration repair` may be needed once since `001..005` were applied via MCP) and enable *Settings → Actions → General → Allow GitHub Actions to create and approve pull requests*.
- [ ] **Upload `public/levels/*.json` to `levels` Storage Bucket** (or remove `VITE_REMOTE_LEVELS_URL` in Vercel env settings) so the very first probe returns `200 OK` without relying on the circuit breaker.
- [ ] **Configure Live IAP Provider Keys** (`STRIPE_SECRET_KEY`, `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, or `APP_STORE_PRIVATE_KEY`) in Supabase Edge Function secrets for live receipt verification.

### Priority 2 — Optional Art & 3D Enhancements
- [ ] **Regenerate Remaining Painterly Backdrops (When `image-generator` Capacity Allows):** *Hoi An*, *Sa Pa* (returned HTTP 503 on `2026-12-29`), *Ha Long*, *Can Tho*, plus bespoke backdrops for the 6 newer cities (*Da Lat, Ninh Binh, Quy Nhon, Cat Ba, Con Dao, Phong Nha* currently reusing matching scenic palettes).
- [ ] **Sync `How to Play → Obstacles` Legend Icons:** Replace placeholder icons (flag/lightbulb/gate) in `Obstacles` tab with mini traffic-signal, `?` tarp, and colored padlock graphics matching live gameplay.
- [ ] **Optional Custom `.glb` Showroom Motorcycles:** Author/optimize Meshopt + WebP (≤1024px) `.glb` bikes under `public/assets/models/` (`blender` not installed locally; `loadOptionalBikeGlb` adapter is ready).

### Priority 3 — Native Mobile Packaging, Monetization & Launch Readiness
- [ ] **Capacitor Android & iOS Builds:**
  - Initialize native `android/` and `ios/` projects (`npx cap add android`, `npx cap add ios`), configure app icons/splash screens, OAuth deep-link redirects, native local notifications for 30-minute heart regen, and CI signing/artifact workflows (APK/AAB & IPA).
- [ ] **Production Ad & Billing SDKs:**
  - Replace the simulated 1.7s web Rewarded Ad modal (`src/services/monetization.ts`) with `@capacitor-community/admob`.
  - Integrate `@revenuecat/purchases-capacitor` (or native Google Play Billing / Apple StoreKit 2) and Stripe Checkout for Web.
- [ ] **Store Compliance, Accessibility & Telemetry:**
  - Add Privacy Policy & Terms of Service pages, GDPR/ATT consent prompt, crash reporting (e.g., Sentry), anonymous level funnel analytics (win/loss/drop-off per level), WCAG keyboard/focus/ARIA audit, and EN/VI language toggle.
