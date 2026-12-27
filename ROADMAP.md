# Development Roadmap (`ROADMAP`)

> Planned evolution for **Bike Match – Traffic Puzzle**, organized from completed milestones through long-term cross-platform releases.

---

## Completed (v1.0 – Core Game)
- [x] Pure TypeScript core engine (`src/core/`) decoupled from DOM/Canvas (`Traffic Unblock + 7-slot Match-3 Dock`).
- [x] 6 JSON-driven levels (`public/levels/level-1.json` .. `level-6.json`) indexed by `manifest.json`.
- [x] CLI solver (`npm run solve`) checking solvability, Monte Carlo win rates, and Undo/Booster invariants.
- [x] 4 boosters (`Undo`, `Shuffle`, `Park 3`, `Magnet`), 30-minute heart regen, and repeatable 8th dock slot.
- [x] Three.js 3D motorbike showroom, full-screen Profile, Shop, Teams, Leaderboard, Settings, and Web Audio.
- [x] GitHub Actions CI/CD (`ci.yml`, `deploy.yml`, `auto-pr.yml`, `auto-issue-fix-bot.yml`).

---

## Phase 1: Balance & Level Tooling (v1.1) ✅
- [x] **Difficulty Curve Tuning (Levels 3–4):** Adjusted color distributions for `level-3.json` and `level-4.json` alongside subsequent layout updates.
- [x] **In-browser Level Editor (later removed in Phase 6 to streamline UX):** Prototype grid editor with live solver validation, Playtest Now, and JSON export.

---

## Phase 2: Mechanic Depth, Landmarks & Testing (v1.2)
- [x] **Dedicated Phu Quoc (Level 6) & Nha Trang (Level 4) landmarks** (with Tram Huong Tower).
- [x] **Key-Locked Garage Mechanic (`hasKey` / `lockedByKey`)** for Levels 5–6.
- [ ] **New Puzzle Mechanics (Levels 7–25+):**
  - **Multi-Key & Colored Locks:** Multiple keys unlocking specific garage groups; return of 2-cell Cargo bikes on wider lanes.
  - **Traffic Signals & Mystery Bikes:** Alternating lane signals and covered bikes revealing their color once unblocked.
  - **Daily Challenge & Remote Level Packs:** Serve new level packs from CDN/Supabase Storage without rebuilding the app.
- [ ] **Expanded Vietnam Landmark Map:** Add *Hoi An, Sa Pa, Ha Long, Can Tho* backdrops.
- [x] **Automated Test Suites:** Vitest unit tests (`src/core/`) and Playwright E2E smoke test.

---

## Phase 3: Live-Service Backend, Cloud Save, Clans & Monetization (v2.0) ✅
- [x] **Supabase PostgreSQL & Edge Functions:** Schema `001_initial_schema.sql`, Postgres optimization migration `002_postgres_best_practices.sql` (8 FK/leaderboard indexes, `(select auth.uid())` RLS, RPC `get_global_leaderboard`), Realtime seed `003_seed_clans_and_realtime.sql`, and CORS-enabled Edge Functions (`verify-win`, `verify-receipt`).
- [x] **Hybrid Auth & Cloud Sync:** Automatic Guest JWT session (`ensureSupabaseSession`), ordered `player_profiles` → `player_saves` upsert, **Google OAuth** linking with `identity_already_exists` recovery, and `Customize Profile` (Avatar / Name).
- [x] **Clans Hub, Remote Levels & Monetization Adapters:** Create Clan, Heart Request/Donate, Weekend Clan Chest, Safe Quick-Chat, CDN level loader fallback, Web Rewarded Ads & IAP adapters (`No Ads`, `Tour Pass`), and `capacitor.config.json`.
- [x] **UX & Visual Upgrades:** 2-second `BIKE MATCH!` celebration with 60fps fireworks, sequential *Vietnam Journey* locks, Bike Collection inline SVG gradient fix, PBR `vehicles.png` atlas, six `9:16` portrait backdrops (`720×1280`), and sculpted interactive 360° Three.js r187 showroom.
- [x] **Automated Testing & CI:** `npm run test:unit` (`8/8 PASS`), `npm run test:backend` (`11/11 PASS`), `npm run test:e2e` (`1/1 PASS`), `.env.example`, and `.github/workflows/supabase-deploy.yml`.

---

## Phase 4: Native Mobile Packaging & Production SDKs (Next)
- [ ] Generate native `android/` and `ios/` Capacitor projects and configure APK/AAB & IPA builds via Android Studio / Xcode / GitHub Actions.
- [ ] Wire real **AdMob** (`@capacitor-community/admob`) and **Google Play Billing / Apple StoreKit** (`@revenuecat/purchases-capacitor`) SDKs replacing the Web adapters.
- [ ] Optional bespoke artwork for yellow `Aero Glide 160` and painterly `hue` / `nhatrang` / `hcmc` scenes, plus replacing procedural showroom bikes with custom `.glb` assets if desired.
