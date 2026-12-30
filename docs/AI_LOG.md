# AI Usage Log (`AI_LOG`)

> Tracks AI-assisted development tasks, bugs or regressions discovered during verification, and the concrete fixes applied throughout **Bike Match – Traffic Puzzle**.

## Summary Table

| Task | Tool | What AI Generated | What Had to Be Fixed / Refined |
| :--- | :--- | :--- | :--- |
| Project bootstrap & build config | Antigravity | Generated `package.json`, `tsconfig.json`, `vite.config.ts`, and initial folder layout | Moved level data into `public/levels/` so `vite build` copies them to `dist/`; added `@types/node` for the CLI solver |
| AI Skills import & curation | Antigravity | Imported `gamedev-skills/awesome-gamedev-agent-skills`, `pixijs/pixijs-skills`, and `supabase/agent-skills` | Locked engine routing to Web TS + Canvas 2D + Three.js; later pruned from 87 down to **25 curated skills**, untracked `.agents/skills/`, and documented setup in `AI_SKILLS.md` |
| SVG assets, design tokens & prototypes | Antigravity | Generated 1-cell/2-cell bike SVGs, barrier, garage, `tokens.css`, and prototype screens | Replaced absolute `/assets/...` CSS URLs with relative/data-URI paths for subpath deploys |
| Fix 90° rotation distortion on 2-cell Cargo bikes | Antigravity | Wrote `SpriteSheetManager.drawSprite` rotation logic | Initial pass passed post-rotation world dimensions causing stretched horizontal bikes; switched to local pre-rotation dimensions and added all 6 colors |
| Fix unlosable initial levels (pigeonhole bug) | Antigravity | Generated 5 starter levels (6–9 bikes, <=3 colors with 7-slot dock) | With <=3 colors, dock usage caps at `3×2 = 6 < 7`; redesigned Levels 2–6 to use 5–6 colors |
| Core Engine (`garages` & `deadlock`) | Antigravity | Implemented `applyTap`, `findBlocker`, sequential garage spawners, and win/loss checks | Added `deadlock` loss detection and immutable `cloneState` snapshots for Undo |
| Solver performance optimization | Antigravity | Wrote naive BFS state search in `solve.ts` | Naive BFS hit state explosion (`50,000` cap) on 21–24 bike levels; switched to canonical multiset hash + heuristic best-first search (~5ms) |
| Difficulty curve balancing | Antigravity | Proposed 5-level layouts ordered by bike count | Monte Carlo simulations caught non-monotonic win rates; adjusted colors and garage queues across levels |
| Dock flight & Match-3 timing sync | Antigravity | Implemented Bezier flight animations into the 7-slot dock | Added `MatchSequenceAnim` so triplets hold until the 3rd bike lands before particle bursts and chord SFX play |
| Cartoon & landmark backdrops | Antigravity | Authored vector city scenes and board perimeter details | Preserved high-contrast dark asphalt `#2D333B` inside the puzzle grid while keeping colorful outer scenery |
| Full-height `100dvh` viewport & 9 screens | Antigravity | Expanded centered viewport (`clamp(540px, 68vh, 680px) × 100dvh`) with `ResizeObserver` | Replaced dark stone side panels with clean sky/landscape styling and solid opaque viewport backgrounds |
| Loading screen (`splash-bg.jpg`) | Antigravity (Nano Banana) | Generated `9:16` sunset trio artwork and vector `BIKE MATCH` logo | Kept generated raster text-free and overlaid crisp vector SVG branding |
| SVG icon set & cleanup | Antigravity | Built 29 bold-outline icons in `src/ui/icons.ts` | Removed internal prototype links from Settings and aligned action buttons with flex/grid |
| English UI & hero stage iteration | Antigravity | Translated in-game UI/levels to English and added hero showcase | Made `.game-viewport` opaque and evolved through 2D -> early 3D -> sculpted Three.js r187 showroom |
| Three.js PBR & `pixi.js`/`gsap` setup | Antigravity | Installed `three` (`r187`), `pixi.js` (`v8.23`), `gsap` (`v3.15`) + starter adapters | Standardized async PixiJS `app.init()` and Three.js r187 `PCFShadowMap` / `THREE.Timer` |

---

## Detailed Engineering Log

### 1. Vite Static Build Dropped Root `levels/` Directory
- **Issue:** `vite dev` fetched `./levels/manifest.json`, but `vite build` did not copy it into `dist/`.
- **Fix:** Moved all level JSON files to `public/levels/` as the single source of truth for dev, production builds, and `npm run solve`.

### 2. Absolute `/assets/...` CSS URLs
- **Issue:** Leading-slash URLs returned 404 under GitHub Pages / subpath hosting.
- **Fix:** Converted repeating patterns to SVG data URIs and Vite static asset imports.

### 3. Unlosable Initial Levels (Pigeonhole Principle)
- **Issue:** Starter levels had <=3 colors in a 7-slot match-3 dock (`3 × 2 = 6 < 7` max occupied slots), making failure impossible.
- **Fix:** Kept 3 colors exclusively for Level 1 (`100.0%` random win rate onboarding) and expanded Levels 2–6 to 5–6 colors.

### 4. Rotated 2-Cell Bike Stretching & Missing Colors
- **Issue:** Horizontal 2-cell Cargo bikes rendered squashed after `ctx.rotate(±90°)` and non-purple colors lacked SVGs.
- **Fix:** Passed local unrotated dimensions (`1 × length` cells) into `SpriteSheetManager` and supplied all 6 color variants.

### 5. Solver State Explosion & Difficulty Inversions
- **Issue:** Uninformed BFS exhausted memory on 21–24 bike layouts, and early Level 4 drafts were harder than Level 5.
- **Fix:** Implemented canonical state hashing (`sortedBikeIds | garageLengths | sortedDockColorCounts`) + heuristic priority queue in `src/core/solver.ts`, then rebalanced Levels 4–5.

### 6. Subpage Background Bleed & Modal Contrast
- **Issue:** Transparent subpages exposed the Home 2D backdrop underneath, and modal badges suffered low contrast.
- **Fix:** Gave every screen an opaque dedicated background layer and improved podium/card/modal contrast tokens (`src/style.css`).

### 7. Early 3D Model Framing on Home Plaza
- **Issue:** Early Three.js scooter appeared oversized above the ground line.
- **Fix:** Tuned `rootGroup` scale, camera distance, and `lookAt` target so wheels rested near the ground plane.

### 8. Tailwind CSS v4 Integration
- **Change:** Added `@tailwindcss/vite`, `@import "tailwindcss";`, `@theme`, and wrapped resets/components in `@layer base` and `@layer components` (`src/style.css`, `src/ui/tokens.css`).

### 9. RoomEnvironment IBL & Removal of Static AI Hero Backdrop
- **Change:** Removed `home-hero-3d.jpg` zoom animation and integrated `RoomEnvironment` + `PMREMGenerator` reflections plus procedural canvas textures for early 3D bikes.

### 10. Full-Bleed Home 3D Stage
- **Change:** Switched `.home-3d-stage` to `position: absolute; inset: 0;` to avoid rectangular clipping on mobile and desktop.

### 11. Colorful Street Background Iteration
- **Change:** Iterated on 3D city props and later replaced heavy 3D background geometry with crisp Vietnam landmark backdrops.

### 12. Splash Screen Scaling & Typography
- **Change:** Updated `splash-bg.jpg` with 3 bikes, enlarged `BIKE MATCH` SVG logo (`viewBox="0 0 420 164"`), and enlarged loading bar typography.

### 13–15. Home 3D & Splash Revisions
- Refined headlight/cowl proportions and restored clean smile-free splash artwork before finalizing the current realistic asset pipeline.

### 16. Removed Early Drag Orbit & Added Vietnam Journey Selector
- Added `#home-3d-canvas` tap handler opening *Vietnam Journey* and city skylines across 5+ Vietnamese cities (drag-to-orbit was later re-introduced cleanly in Entry 46 without conflicting with taps).

### 17. Settings Modal Quit Button Overflow & Gameplay HUD Cleanup
- **Issue:** `Quit` overflowed the right edge of `.overlay-card`.
- **Fix:** Switched `.settings-actions` to a 2-column grid, widened `.overlay-card` to `min(440px, 94%)`, and removed redundant HUD buttons.

### 18. Centered Home Bike Bar & `Park 3` Reserve Row
- Added `reserve` state (`stashDockToReserve`, `applyReserveTap`) in `src/core/engine.ts` and `renderReserveRow` / `hitTestReserveSlot` in `src/render/game-view.ts`, replacing Hint with **Park 3**.

### 19. `Shuffle` Dropped Stashed Reserve Bikes
- **Issue:** `shuffleBoardColors()` returned a new state omitting `reserve`.
- **Fix:** Preserved `reserve: [...(state.reserve ?? [])]` and simplified booster buttons to large icons.

### 20. 3 Error Hearts, Temporary 8th Dock Slot & 3-Minute Timer
- Added `3/3` mistake hearts (`out_of_hearts`), `unlockExtraDockSlot()` (`dock_full`), and pausing `03:00` countdown (`timeout`).

### 21. Audio Track Routing & Full-Screen Settings
- Added `src/vite-env.d.ts` declarations for audio assets, routed Home / Gameplay tracks via `src/audio/sfx.ts`, and converted `#settings-modal` to full-screen.

### 22. Phase 1 Balancing & Prototype Level Editor
- Tuned Levels 3–4 and built a standalone Level Editor module (later removed in Entry 33 to simplify the app).

### 23. Isometric Bike SVGs & Exhaust Smoke Trails
- Aligned board/flight/dock orientation (`down: 0`), spawned periodic exhaust puffs (`spawnExhaustPuff`), and normalized Levels 4–6 to 1-cell bikes.

### 24. Looping Video Tutorial Popup
- Added `Basics`, `Boosters`, and `Obstacles` animated 60fps tabs in `src/ui/tutorial.ts`, `src/ui/tutorial-demos.ts`, and `src/styles/tutorial.css`, plus **Replay Tutorial** in Settings.

### 25. 4-Way BFS Exit Pathfinding (`findBlocker`)
- **Issue:** Straight-ray exit checks falsely blocked bikes that could steer around obstacles to reach the bottom row.
- **Fix:** Upgraded `findBlocker()` (`src/core/engine.ts`) to 4-way BFS returning `exitPath`, animated smoothly via `exitWaypoints` in `src/render/game-view.ts`.

### 26. Key-Locked Garages, Economy Tuning & Playtest
- Added `hasKey` / `lockedByKey` / `unlockedGarages`, updated 8th-slot cost to `900` Coins, locked Teams/Collection until Level 6, and added `spawnWinFireworks()`.

### 27. Landmark Separation, Rules Tab & Synced Notifications
- Split Level 4 (*Nha Trang* with *Tram Huong Tower*) and Level 6 (*Phu Quoc*), added the 4-card animated `Rules` tutorial tab, showed `Hearts Remaining` on loss, and synced Notification toggles with `Notification.permission`.

### 28. Hybrid Cloud Backend, Clans Hub, Remote Levels, IAP/Ads & Capacitor
- Added `supabase/migrations/001_initial_schema.sql`, Edge Functions (`verify-win`, `verify-receipt`), `src/services/backend-client.ts`, `src/services/monetization.ts`, `VITE_REMOTE_LEVELS_URL` fallback, and `capacitor.config.json`.
- **Build Fix:** Replaced nonexistent `finalState.timeLeftSec` in `result-modal.ts` with `Math.max(5, finalState.moves * 3)`.

### 29. Supabase Postgres Best Practices Migration
- Added `./supabase/migrations/002_postgres_best_practices.sql`: 8 FK/leaderboard indexes, partial index on `remote_levels`, cached `(select auth.uid())` RLS policies scoped `to authenticated`, `updated_at` triggers, and `public.get_global_leaderboard(p_limit)`.

### 30. Anonymous Guest JWT Auth & Ordered Upserts
- Added `ensureSupabaseSession()` (`/auth/v1/signup` anonymous + refresh flow) in `./src/services/backend-client.ts`, ordered `player_profiles` → `player_saves` upserts, and forwarded user JWTs to Edge Functions.

### 31. Automated Backend Tests & Supabase CI/CD
- Added `npm run test:backend` (`tests/backend/backend-client.test.ts`, `tests/backend/supabase-schema.test.ts`), integrated into `./.github/workflows/ci.yml`, and added `./.github/workflows/supabase-deploy.yml`.

### 32. `BIKE MATCH!` Celebration & Fireworks
- Added `./src/ui/screens/win-celebration.ts` and `./src/styles/win-celebration.css` (subsequently tuned to 2 seconds) delaying the Coin reward modal until after the celebration.

### 33. Removed Level Editor & Enforced Sequential Unlocks
- Deleted prototype Level Editor code/CSS, locked uncleared levels in `./src/ui/screens/journey.ts`, and restricted Home carousel arrows to unlocked skins in `./src/main.ts`.

### 34–35. Google OAuth Identity Linking & Realtime Leaderboard
- Narrowed `AuthProvider` to `'guest' | 'google'`, added `captureOAuthSessionFromUrl` and `linkAccountProvider`, replaced mocked leaderboard rows with `fetchGlobalLeaderboard` + `subscribeLeaderboardRealtime`.

### 36. Google OAuth Name/Avatar Sync & `Customize Profile`
- Synced `full_name`/`avatar_url` into `PlayerProfile.avatarUrl`, displayed real avatars on Home and Profile, and added **Change Avatar** (160×160 crop) / **Edit Name** choices.

### 37. Consolidated Settings & Cloud Save Trigger
- Removed duplicate `#btn-edit-name` from Settings and upgraded `#btn-settings-progress` to trigger `syncProfileToCloud` with `Syncing…` state.

### 38. Level 6 `Magnet` Key-Garage Deadlock Fix
- **Issue:** `useMagnet` removed key-bearing bike `b5` without clearing `g.lockedByKey`, causing `No Valid Exits!` deadlocks on Level 6.
- **Fix:** Unlocked garages whenever `removedBoardBikes.some((b) => b.hasKey)` and guarded spawn loops with `if (g.lockedByKey || g.queue.length === 0) continue;`.

### 39. Live Realtime Clans & Leaderboard Data
- Added `./supabase/migrations/003_seed_clans_and_realtime.sql` (6 seeded Vietnam clans, `get_clans_leaderboard()` RPC, Realtime publication for 4 tables) and removed status banner copy in `./src/ui/screens/social.ts`.

### 40. Bike Collection SVG Gradient ID Collision & Personal Project Alignment
- Fixed blank Bike Collection cards in `./src/ui/icons.ts` by switching `renderScooterSkinIcon` to inline `?raw` SVGs with per-color gradient ID prefixes.
- Retired legacy assignment packaging and aligned documentation around an independent personal project.

### 41–42. Vitest Unit Tests, Playwright E2E & `node:process` Fix
- Added `vitest.config.ts`, `playwright.config.ts`, `tests/unit/*.test.ts` (8/8 PASS), `tests/e2e/main-flow.spec.ts` (PASS), and CI integration.
- Added `import process from 'node:process';` in `./playwright.config.ts` to resolve `ts(2591)` cleanly without polluting browser globals.

### 43. PBR Asset Pack (`vehicles.png` Atlas, Showcase WebPs, 3 City WebPs & Lighting)
- Generated 10 studio raster sources via `image-generator` (5 bikes, `barrier`, `garage`, and painterly morning *Hanoi / Da Nang / Phu Quoc* vistas).
- Worked around `RESOURCE_EXHAUSTED` (HTTP 429) by generating `bike-1-yellow` via metallic HSV lacquer shift from `bike-1-red`, flood-fill cutout + wheel-spoke alpha clearing + halo decontamination, packing `public/assets/spritesheet/vehicles.png` (`1024×512` RGBA, verified via `asset_report.py`), outputting `showcase-*.webp`, removing third-party decals from `splash-bg.jpg` via local harmonic inpainting, and updating `theme-backdrop.ts`, `game-view.ts`, `tutorial.ts`, `tutorial-demos.ts`, `player-profile.ts`, and `index.html` (`24h cooldown` → `30m/heart`).

### 44. Completed All 6 City Map Backdrops, Granite Terrace & Full-Bleed Stage
- Abandoned rough procedural NumPy landscapes in favor of openly licensed Wikimedia Commons photos stylized to painterly sunlit morning WebPs (`1200×800`, 89–105 KB each): **Hue** (`CC BY 2.0`, Esmée Winnubst), **Nha Trang / Hon Noi** (`Public domain`, Minh Duc Ly), and **Ho Chi Minh City** (`CC BY 4.0`, Alexkom000), recorded in `asset-manifest.json` and `README.md`.
- Upgraded `src/render/theme-backdrop.ts` (beveled granite/travertine paver terrace), `src/render/game-view.ts` (dashed lanes, stop bar, chevrons, curb dashes, slotted drains, warm sunlit glaze), and `src/style.css` (seamless full-bleed `.stage` and blurred city subpages).

### 45. Restored Dark Desktop Outer Backdrop & Temporary 2D Cutout Trial
- Reverted outer desktop `body` background to the original midnight-slate gradient (`#090e1a → #131d36 → #070b14`), removed the opaque grey-blue circular turntable disc obscuring Home scenery, upgraded `showcase-*.webp` to `640×640`, and trialed a HiDPI 2D cutout renderer inside `home-bike-3d.ts`.

### 46. Sculpted Interactive Three.js r187 Showroom & Six `9:16` Portrait Backdrops
- User requested a genuine 3D motorbike model centered over properly proportioned portrait city backdrops (not a flat 2D cutout floating over water).
- Produced six `720×1280` (`9:16`) portrait backdrops (`src/assets/bg-*-portrait.webp`, 50–74 KB each) extending skies upward smoothly, keeping full Vietnamese landmarks uncropped, and adding perspective granite / teakwood boardwalk terraces in the lower frame (`src/style.css`: `50% 72%` desktop, `50% 58%` under `@media (max-aspect-ratio: 3 / 5)`).
- Refactored the 3D showroom into modular Three.js r187 files: `src/render/bike-textures-3d.ts` (353 lines — procedural PBR maps: tire V-tread, pleated leather, metallic clearcoat flake, carbon weave, perforated rotor, TFT dash, license plate `59-BM 088.68`, AO shadows), `src/render/bike-geometry-3d.ts` (651 lines — sculpted `makeLoftedShell`, `LatheGeometry` tires, Y-spoke/wire wheels, drilled rotors + calipers, locked `mufflerGroup` exhausts, coil-over shocks, finned engine crankcase, clear projector headlights with LED DRLs), `src/render/bike-models-3d.ts` (696 lines — rebuilt all 6 bikes), and `src/render/home-bike-3d.ts` (527 lines — `THREE.Timer`, `PCFShadowMap` `2048×2048`, `RoomEnvironment`, transparent `ShadowMaterial` synced to `baseY`, inertia-damped 360° drag rotation).
- **Bugs caught & fixed during Playwright WebGL QA:** (1) `attachTabSwipeGesture` (`src/ui/navigation.ts`) hijacked `#home-3d-canvas` drags and switched to `Ranks` → excluded `#home-3d-canvas`; (2) Cub 99 leg shields swung outward around origin, cowl clipped through headlight, and exhaust end-cap tilted detached → unified curved apron shell, moved headlight forward, locked muffler parts into one `Group`; (3) `shadowCatcher` sat at `y = 0` below `rootGroup.position.y` → synced `shadowCatcher.position.y = baseY`; (4) `gunmetalMat` shared `engineFinBump` causing striped rims → removed bump map from smooth alloy.
- **Verification:** `npm run build` PASS (`2.13s`, clean `three` `550.96 kB` chunk), `npm run solve` PASS (6/6 + Undo/Booster invariants), `test:unit` 8/8 PASS, `test:backend` 11/11 PASS, `test:e2e` 1/1 PASS (`28.3s`), `STILL_HOME_AFTER_DRAG: 1`, `ERRORS: []`; visually verified desktop, rotated 3D profile, and `390×844` mobile screenshots.

### 47. Curated 25 AI Skills, Untracked `.agents/skills/`, Added Rules & Standardized English Docs
- Pruned 62 unused engine/genre skills from `.agents/skills/`, retaining 25 stack-focused skills documented with upstream URLs and PowerShell/Bash/CLI setup scripts in `AI_SKILLS.md`.
- Added `.agents/skills/` to `.gitignore` and untracked 383 indexed files (`git rm -r --cached .agents/skills`) while keeping local copies intact.
- Added `.agents/rules/workflow-and-git.md` (`trigger: always_on`) encoding the Verify → Log → Commit → Push pipeline and English-only documentation standard.
- Translated all repository Markdown documentation (`README.md`, `AGENTS.md`, `AI_SKILLS.md`, `ROADMAP.md`, `HISTORY.md`, `AI_LOG.md`, `docs/DESIGN_SYSTEM.md`, `.agents/memory/MEMORY.md`) into English.

### 48. Phase 1: P0 Security/Logic Fixes, Legacy Cleanup & Modularity Refactor
- **Edge Functions (`verify-win`, `verify-receipt`):** Split caller identity verification (`authClient` with anon key + user JWT) from database writes (`adminClient` using pure `SUPABASE_SERVICE_ROLE_KEY`, no header override). Added duration sanity, hex `moveTraceHash` validation & duplicate trace replay rejection in `verify-win`; changed `verify-receipt` to fail closed (HTTP `501`) unless provider keys or explicit `ALLOW_MOCK_RECEIPTS=true` are set. Updated `tests/backend/supabase-schema.test.ts`.
- **XSS Hardening:** Added `src/ui/escape-html.ts` (`escapeHtml`, `sanitizeAvatarUrl`) and escaped all dynamic interpolations in `src/ui/screens/social.ts` and `src/ui/screens/profile-modal.ts` (verified live: `<img src=x onerror=window.__xss=1>` rendered safely as literal text, `XSS_TRIGGERED: null`).
- **Hearts, Boosters & Reserve Deadlock:** Fixed `result-modal.ts` (`Math.max(0, profile.hearts - 1)` + `nextHeartAt` initialization), added zero-heart Shop redirect gate in `gameplay-controller.ts`, moved booster/coin deduction **after** null checks in `handleShuffle` / `handleReserve` / `handleMagnet`, and added deadlock detection to `applyReserveTap` (`src/core/engine.ts` + Vitest test in `tests/unit/engine.test.ts`).
- **Cleanup:** Untracked 9 files under `supabase/.temp/`, deleted 12 unused legacy assets/adapters (`home-hero-3d.jpg`, `outer-night-city.jpg`, unused SVGs, `three-stage.ts`, `pixi-stage.ts`), and uninstalled `pixi.js` + `gsap` (13 packages removed).
- **Modularity Refactor:** Split `src/style.css` (2,560 → 45-line hub + 8 balanced sheets under `src/styles/`), fixed relative CSS `url('../assets/...')` paths caught by Vite build warnings, split `src/services/backend-client.ts` (923 → 50-line barrel + `supabase-auth.ts`, `cloud-save.ts`, `clans-api.ts`), split `src/render/game-view.ts` (1,688 → 775 + `board-types.ts`, `board-vfx.ts`, `board-trays.ts`), extracted `gameplay-controller.ts` + `social-controller.ts` (`src/main.ts` 1,130 → 608), and extracted `shop-markup.ts` + `profile-markup.ts` (`index.html` 822 → 656).
- **Verification (Checkpoint 1):** `npm run build` PASS (`1.62s`, 0 warnings about unresolved CSS URLs), `npm run solve` PASS (6/6 + invariants), `test:unit` `9/9 PASS`, `test:backend` `11/11 PASS`, `test:e2e` `1/1 PASS`, `verify_phase1.mjs` `ERRORS: []`.

### 49. Phase 2: Four New Mechanics, Rebalanced Curve (L1–L6) & Levels 7–10
- **Core Engine & Solver (`src/core/types.ts`, `engine.ts`, `solver.ts`):**
  - **Multi-Key Colored Locks (`gold` | `cyan` | `ruby`):** Added `keyColor` / `lockColor` with legacy `hasKey` / `lockedByKey` defaulting to `'gold'`. `applyTap` and `applyMagnet` unlock only matching garages; `validateLevelSchema` ensures every locked garage has a matching key bike; `serializeCanonicalState` encodes lock color keys (`Lg`/`Lc`/`Lr`).
  - **Traffic Signals (`TrafficSignal`):** Added `signals?: TrafficSignal[]`, deterministic `isSignalRed(signal, moves)` and `getSignalMovesUntilFlip(signal, moves)`. Red cells block `findBlocker` BFS; canonical solver hashing includes signal cycle phase (`(moves + offset) % (2 * period)`).
  - **Mystery Bikes (`hiddenColor`, `revealed`):** Added tarp-concealed bikes that reveal automatically via `revealEligibleMysteryBikes` when an orthogonally adjacent cell clears (via `applyTap` or `applyMagnet`) or when the bike becomes exitable; added `revealedBikeIds` outcome field.
  - **2-Cell Cargo BFS Upgrade:** Updated `findBlocker` to seed 4-way BFS from **all** cells occupied by a multi-cell bike (fixing front-cell exit detection for `length: 2` Cargo haulers).
- **Rendering & UI:** Created `src/render/board-mechanics.ts` (colored padlocks, colored key badges, traffic signal housings with countdown pips, woven mystery tarps with `?` emblem). Wired into `board-trays.ts` and `game-view.ts` (including `"REVEALED!"` particle burst and orientation-aware ellipses for horizontal 2-cell Cargo). Added palette/CSS fallbacks for `hoian`, `sapa`, `halong`, and `cantho` (`theme-backdrop.ts`, `home.css`), extended `VIETNAM_JOURNEY_STOPS` (`journey.ts`), and updated `tutorial.ts` (`Obstacles` tab + triggers for Levels 7–10; fixed missing `'help'` icon -> `'hint'`).
- **Level Rebalancing & Expansion (`public/levels/level-1.json` .. `level-10.json`):**
  - Smoothed L1–L6 progression (`level-2` `49.2%`, `level-3` `31.0%`, `level-4` `11.2%`, `level-5` `4.0%`, `level-6` `0.2%`) and authored Levels 7–10 introducing one new mechanic per stop (*Hoi An* Multi-Key, *Sa Pa* Traffic Signals, *Ha Long* Mystery Tarps + Ruby Lock, *Can Tho* 2-Cell Cargo + Signals + Multi-Key Finale).
  - Fixed color count typo in `level-10.json` caught by `validateLevelSchema` and updated `tests/unit/new-mechanics.test.ts` (clarifying non-adjacent tap vs adjacent reveal on Mystery Bike).
  - Updated `tests/e2e/main-flow.spec.ts` Journey card expectation from `6` to `10`.
- **Verification (Checkpoint 2):** `npm run solve` **10/10 `SOLVABLE`** (`L1 100.0% → L2 49.2% → L3 31.0% → L4 11.2% → L5 4.0% → L6 0.2% → L7 1.0% → L8 0.0% → L9 0.0% → L10 0.0%`, Undo 1,000 + Booster 300 `PASS`), `npm run test:unit` **`14/14 PASS`**, `npm run test:backend` **`11/11 PASS`**, `npm run test:e2e` **`1/1 PASS` (`28.9s`)**, `npm run build` **`PASS` (`1.60s`)**.

### 50. Phase 3: Bespoke Yellow Bike & Hue Art, 4 New City Vistas, `.glb` Loader & Migration `004` Social Realtime
- **Visual QA Fixes (from Phase 2 subagent inspection):**
  - Replaced flat `?` rounded rectangles on Mystery Bikes with contoured, woven-hatch draped tarp covers featuring fold creases and yellow tie-down straps (`src/render/board-mechanics.ts`).
  - Added high-contrast dark medallion + white ring behind colored keys (`renderColoredKeyBadge`) and hid next-queue color dots on locked garages (`src/render/board-trays.ts`) to remove lock/queue color confusion.
  - Replaced hard horizontal fallback split in `src/render/theme-backdrop.ts` with a smooth continuous vertical gradient.
- **Asset Upgrade & Provenance (`public/assets/spritesheet/asset-manifest.json`, `README.md`):**
  - Generated bespoke yellow `Aero Glide 160` (`image-generator`), mirrored horizontally to match board down-left facing, ran hole-aware cutout, replaced the `bike-1-yellow` slot in `vehicles.png` (`1024×512` RGBA, `asset_report.py` `"ok": true`), `bike-1cell-yellow.png`, and `showcase-yellow.webp` (`640×640`).
  - Upgraded `bg-hue.webp` (`1200×800`) and `bg-hue-portrait.webp` (`720×1280`) from a bespoke painterly AI *Hue Imperial Citadel* vista with level granite promenade terrace.
  - `image-generator` returned HTTP 503 capacity errors on *Nha Trang*, *HCMC*, and *Hoi An*; kept existing stylized *Nha Trang*/*HCMC* and generated painterly sunlit morning WebPs + `9:16` `720×1280` portraits for **Hoi An** (`CC BY 4.0`, Supanut Arunoprayote), **Sa Pa** (`CC BY-SA 3.0`, Ekrem Canli), **Ha Long** (`CC0`, Syced), and **Can Tho** (`CC BY 2.0`, Brian Snelson). Wired into `theme-backdrop.ts` and `src/styles/home.css`.
- **Optional Drop-in `.glb` Adapter:** Added `src/render/bike-gltf-loader.ts` (`GLTFLoader` + bbox auto-normalization to `y=0`, shadows, sRGB) gated on `public/assets/models/manifest.json` (`{ "models": {} }`) to guarantee zero 404 console errors when procedural bikes are active; hooked into `src/render/home-bike-3d.ts`.
- **Supabase Migration `004` & Social Realtime:** Added `supabase/migrations/004_social_realtime.sql` (`clan_quick_chats`, `clan_heart_donations` dedup PK, FK indexes, `(select auth.uid())` RLS, atomic `donate_clan_heart(uuid)` RPC rewarding +15 Coins once, `get_streak_rivals(int)` RPC, Realtime publication). Wired live helpers with offline local fallback in `src/services/clans-api.ts`, `backend-client.ts`, `src/ui/screens/clan-hub.ts` (split cleanly out of `social.ts`), and `social.ts`; extended `tests/backend/supabase-schema.test.ts` (**`12/12 PASS`**).
- **Final Visual QA Fixes (Playwright subagent review):**
  - Fixed `390×844` mobile top HUD overflow (`base-layout.css` `@media (max-width: 440px)`) where the Settings button clipped ~35% off the right edge → now sits at `x=340, w=40` (`10px` clean right margin inside `390px`).
  - Fixed horizontal 2-cell Cargo bike (`c3` in Level 10) standing upright across Rows 3 and 5 by rotating `length === 2 && isHoriz` sprites `±Math.PI / 2` inside `src/render/game-view.ts` (fits cleanly inside `2×1` shadow bounds; noted future art polish for a dedicated side-profile horizontal Cargo sprite).
- **Verification (Checkpoint 3):** `npm run build` PASS (`1.71s`, 0 errors), `npm run solve` **10/10 `SOLVABLE` + invariants PASS**, `test:unit` **`14/14 PASS`**, `test:backend` **`12/12 PASS`**, `test:e2e` **`1/1 PASS` (`26.4s`)**, `asset_report.py` on `vehicles.png` (`"ok": true`), `verify_phase3.mjs` `ERRORS: []`, and `p3_fix_verify.mjs` re-checked by QA reviewer.

### 51. Live Web Progress Check CI, Auto-Issue & Auto-PR Pipeline
- **Added `scripts/check-live-web.mjs` (`npm run check:web`):** Checks both live production deployments (**Vercel** and **GitHub Pages**) for HTTP `200`, `levels/manifest.json` + all level JSONs + spritesheet assets, desktop `1280×720` Splash → Home → Journey lock count → playable Level 1 win (`BIKE MATCH!` → `Level 1 Complete!`), and mobile `390×844` HUD bounds (`Settings` button unclipped inside viewport), saving `artifacts/web-check/report.json` + screenshots (ignored via `.gitignore`).
- **Added `.github/workflows/web-progress-check.yml`:** Triggers after `Deploy GitHub Pages` succeeds, every 6 hours via cron (`17 */6 * * *`), and via `workflow_dispatch` with optional `target_urls` override. Uploads `web-check-report` artifacts for 14 days.
- **Upgraded `.github/workflows/auto-issue-fix-bot.yml`:** Now watches **`CI`**, **`Web Progress Check`**, and **`Supabase Backend CI/CD`**. On failure, downloads `web-check-report` (when applicable), creates or updates a deduplicated `ci-failure` Issue, and **immediately creates an automated PR** on `fix/auto-issue-<num>` (ready-for-review fix PR if deterministic manifest/JSON repairs pass `build` + `solve`, otherwise a Draft triage PR containing `.github/ci-reports/issue-<num>.md`). Auto-closes matching issues and stale draft triage PRs once the workflow recovers.
- **Safeguards:** Excluded `fix/auto-issue-*` in `.github/workflows/auto-pr.yml` to prevent duplicate PRs; added `SUPABASE_DB_PASSWORD` preflight diagnostic and `set -euo pipefail` in `.github/workflows/supabase-deploy.yml`; avoided bash `${{ ... }}` interpolation.
- **Live Calibration Fixes:** Switched Playwright `goto` from `networkidle` to `domcontentloaded`, added a safety tap for top-row center bike `(col 2, row 0)` in Level 1 sweep, raised `#btn-home-play` visibility timeout from `22s` to `35s`, and added a `380ms` settle wait after closing Journey.
- **Production Bug Caught by Live Web Check (`src/io/levels.ts`, `src/main.ts`):** Live Vercel diagnostics revealed two stacked bugs: (1) `VITE_REMOTE_LEVELS_URL` (`llzkusczctwnraxnjiej.supabase.co/storage/v1/object/public/levels`) returned HTTP `400` for `manifest.json` and all `level-1..10.json` files on every load and Play tap; (2) `init()` called `bindEvents()` before `await gameplay.startLevelByIndex(..., false); switchScreen('home');`, so tapping Play while the dead bucket responded snapped the player back to Home! Added a `2.5s` timeout + session circuit breaker (`remoteLevelsUnavailable`) + `levelCache` Map in `src/io/levels.ts`, and moved initial level preload + `switchScreen('home')` before `bindEvents()` in `src/main.ts`.

### 52. Live Mockup Gallery & Real Metrics Documentation (`README.md`, `docs/METRICS.md`, `docs/DESIGN_SYSTEM.md`)
- **Live post-`abda582` production verification (`npm run check:web`):** **`ok=true`** in `45.2s` — **Vercel** (`HTTP 200`, `711 ms` TTFB, `10/10` levels, L1 Win `PASS`, mobile HUD `PASS`, `0` errors) and **GitHub Pages** (`HTTP 200`, `396 ms` TTFB, `10/10` levels, L1 Win `PASS`, mobile HUD `PASS`, `0` errors).
- **Mockups (`docs/mockups/*.webp`, `215 KB` total):** Exported 6 optimized real Playwright screenshots (`home-hue-3d`, `home-mobile-halong`, `garage-collection`, `gameplay-l7-hoian`, `gameplay-l9-halong`, `gameplay-l10-cantho`) embedded across `README.md` and `docs/DESIGN_SYSTEM.md`.
- **Real Metrics & Mermaid Charts (`docs/METRICS.md`, `README.md`):** Added GitHub-native `xychart-beta` charts for random win rates & solver states across Levels 1–10, exact `vite build` chunk sizes (`index` `252.58 kB` / `75.87 kB` gz, `three` `600.51 kB` / `149.45 kB` gz), test suite timings, live health table, 6 CI/CD workflows, and exact `src/` line counts (`58` files, `16,000` lines).

### 53. Organized Root Documentation Into `docs/`
- Moved `AI_LOG.md`, `AI_SKILLS.md`, `CONTRIBUTING.md`, `HISTORY.md`, and `ROADMAP.md` into `docs/` via `git mv` (preserving history). Root now holds only standard GitHub/agent entrypoints (`README.md`, `LICENSE`, `AGENTS.md`, `CLAUDE.md`) and build/tool configs.
- Updated every link and reference across `README.md`, `AGENTS.md`, `CLAUDE.md`, `.agents/rules/workflow-and-git.md`, `.agents/memory/MEMORY.md`, and `docs/CONTRIBUTING.md` (fixed `../LICENSE`).

### 54. Audited & Rebuilt Remaining-Work Roadmap (`docs/ROADMAP.md`)
- Audited live CI runs (`ff0529a`: `CI`, `Deploy GitHub Pages`, `Web Progress Check`, and `Auto Issue & Auto-Fix Bot` all green), `src/services/monetization.ts`, `supabase/functions/verify-receipt/index.ts`, and `capacitor.config.json`.
- Rewrote `docs/ROADMAP.md` with a concise completed summary and a prioritized 4-tier backlog (**P1** Ops/Supabase/Vercel/receipts, **P2** Levels 11–25+/Daily/tests/modularity, **P3** horizontal Cargo sprites/painterly art/GLB/audio compression/trophy icon, **P4** Capacitor/AdMob/Billing/store compliance/i18n).

### 55. P1 Complete: Live Supabase Deployment (`004` & `005`, Edge Functions v5/v4, `levels` Bucket) & Strict Receipt Verification
- **Live Supabase MCP Inspection (`llzkusczctwnraxnjiej`):** Found `storage.buckets` empty (`[]` — root cause of Vercel HTTP `400`s!), migrations `004` missing live, Edge Functions still on older versions (`verify-win` v4, `verify-receipt` v3), and Security Advisor `ERROR` on `public.leaderboard_global` (`security_definer_view`).
- **Live Fixes Applied via Supabase MCP:**
  - Applied `004_social_realtime.sql` (`clan_quick_chats`, `clan_heart_donations`, FK indexes, `(select auth.uid())` RLS, `donate_clan_heart` RPC with `anon` execute revoked, `get_streak_rivals` RPC, Realtime publication).
  - Created & applied `005_security_and_daily_challenge.sql` (switched `public.leaderboard_global` to `security_invoker = true` clearing the Security Advisor `ERROR`, created public `levels` Storage bucket + read policy, added `daily_challenge_scores` table/RLS/index + `get_daily_leaderboard` RPC). Verified **12/12 `public` tables have `rls_enabled: true`**.
  - Made `001_initial_schema.sql` policies idempotent (`drop policy if exists`) to match `002..005`.
  - Deployed hardened **`verify-win` v5** and **`verify-receipt` v4** (now with real Stripe PaymentIntent/Checkout, Google Play Developer API v3 RS256 JWT, and Apple App Store Server API v1 ES256 JWT verification adapters, failing closed `501` until provider keys are set).
- **Client Monetization Hardening (`src/services/monetization.ts`):** When Supabase Cloud is active (`cfg.enabled`), `purchaseIapProduct` now requires `res.ok && data.verified === true` before granting coins/entitlements unless `VITE_ALLOW_MOCK_IAP === 'true'` is explicitly configured.
- **Verification (P1 Checkpoint):** `npm run test:backend` **`13/13 PASS`**, `npm run build` **`PASS` (`1.30s`)**, `verify-win` v5 & `verify-receipt` v4 `ACTIVE`.

### Entry 56 — P2: Levels 11–25, Daily Challenge, Engine/View Modularity & Test Expansion (`2026-12-29`)
- **Problem / Goal:** Complete the P2 roadmap milestone: expand campaign from 10 to 25 Vietnamese landmark levels, build a deterministic UTC Daily Challenge with streak tracking & live Supabase leaderboard, split `engine.ts` (`859` lines) and `game-view.ts` (`799` lines) under soft caps, and add unit/E2E coverage for `levels.ts`, `escape-html.ts`, `daily-challenge.ts`, Daily Challenge UI, zero-heart Shop redirect, and `390×844` mobile HUD.
- **Changes:**
  - Added 6 Vietnam themes (`dalat`, `ninhbinh`, `quynhon`, `catba`, `condao`, `phongnha`) to `src/core/types.ts`, `src/render/theme-backdrop.ts`, and `src/ui/screens/journey.ts`.
  - Extracted `src/core/engine-boosters.ts` (`406` lines, leaving `src/core/engine.ts` at `477` lines with strict one-way imports by keeping `consumeTemporaryExtraSlot` in `engine.ts`) and `src/render/game-view-bikes.ts` (`205` lines, leaving `src/render/game-view.ts` at `683` lines) with built-in support for dedicated horizontal Cargo sprites (`bike-2h-${color}`).
  - Generated `public/levels/level-11.json` .. `level-25.json` (`6×6` and `6×7`, combining Multi-Key Colored Locks, Traffic Signals, Mystery Tarps, and vertical/horizontal 2-cell Cargo Haulers) and updated `public/levels/manifest.json` (`25` entries).
  - Implemented `src/core/daily-challenge.ts` (`getUtcDateKey`, `generateDailyChallengeLevel`), added `dailyStreak` / `dailyBestStreak` / `dailyLastCompletedDate` to `src/state/player-profile.ts`, fixed RPC param (`p_challenge_date`) and insert conflict mode (`resolution=ignore-duplicates`) in `src/services/clans-api.ts` to match migration `005`, added Daily Challenge button (`#btn-home-daily`) and 4-column Leaderboard `Daily` tab (`index.html`, `home.css`, `subpages.css`, `social.ts`, `result-modal.ts`, `gameplay-controller.ts`, `main.ts`).
  - Added `tests/unit/levels-io.test.ts` (fixed `getRemoteLevelsBaseUrl` in `src/io/levels.ts` to check `import.meta.env?.VITE_REMOTE_LEVELS_URL` + `process.env` fallback so Vitest `vi.stubEnv` works), `tests/unit/escape-html.test.ts`, `tests/unit/daily-challenge.test.ts` (verifies 10 consecutive UTC dates solve cleanly), updated `tests/e2e/main-flow.spec.ts` to read manifest length dynamically, and added `tests/e2e/extended-flow.spec.ts`.
  - Fixed two test bugs found during verification: `new-mechanics.test.ts` hardcoded level count `10` (updated to `>= 25`), `social.ts` had a duplicated `if (activeLbTab === 'daily')` block inside `.then()`, and `extended-flow.spec.ts` needed `{ force: true }` on `#btn-home-play` because of the breathing CSS animation (`@keyframes cta-breathe`).
- **Verification:** `npm run solve` **25/25 `SOLVABLE`**, Undo 1,000 + Booster 300 **`PASS`**; `npm run test:unit` **`20/20 PASS`**; `npm run test:backend` **`13/13 PASS`**; `npm run test:e2e` **`4/4 PASS`**.

### Entry 57 — P3: Horizontal Cargo Sprites, Painterly Vistas, Audio Compression, Lazy Three.js & Visual QA (`2026-12-29`)
- **Problem / Goal:** Complete the P3 polish milestone: replace rotated vertical Cargo sprites with dedicated horizontal side-profile sprites, upgrade backdrops (*Nha Trang, HCMC*) and reframe *Can Tho*, clean yellow rear-fairing pseudo-text, compress MP3 BGM by ~75% with safe loudness, lazy-load `three-*.js`, refine the mobile bottom-nav trophy SVG, and verify desktop + mobile screenshots.
- **Changes:**
  - Generated bespoke right-facing horizontal 2-cell Cargo Cub render (`image-generator`), ran hole-aware spoke cutout + HSV red-lacquer recolor into all 6 colors (`red`, `blue`, `green`, `yellow`, `purple`, `orange`), and packed `bike-2h-*` (`332×248` each) into `public/assets/spritesheet/vehicles.png` (`1024×1024` RGBA, `asset_report.py --require-alpha`: `"ok": true`).
  - Upgraded `src/assets/bg-nhatrang*.webp` and `src/assets/bg-hcmc*.webp` to cohesive bespoke painterly morning vistas (`image-generator`), rebuilt seamless cosine-feathered `9:16` portrait backdrops with zero edge streaks or balustrade seams, and reframed `bg-cantho-portrait.webp` so the boatman isn't occluded behind the 3D scooter (`Hoi An`/`Sa Pa` returned HTTP 503 capacity error — left cleanly on existing stylized WebPs without spam retrying).
  - Healed the faint pale rear-fairing pseudo-text decal on `src/assets/bikes/showcase-yellow.webp` (`1,034` pixels), synced `public/assets/bikes/bike-1cell-yellow.png` and `vehicles.png#bike-1-yellow`, and updated `public/assets/spritesheet/asset-manifest.json` (`v2.1.0`).
  - Re-encoded `src/assets/audio/home.mp3` (`2.37 MB → 593.5 KB`) and `gameplay.mp3` (`7.11 MB → 1.78 MB`) directly from `HEAD` via `ffmpeg` (`-af loudnorm=I=-18:TP=-1.5:LRA=7`, `64 kbps` stereo `32 kHz`, **-75% / -7.11 MB saved**).
  - Lazy-loaded `src/render/home-bike-3d.ts` via dynamic `import()` in `src/main.ts` so initial `index-*.js` dropped **`262.45 kB → 177.38 kB`** (`53.44 kB` gz), deferring `home-bike-3d-*.js` (`87.44 kB`) and `three-*.js` (`600.51 kB` / `149.45 kB` gz).
  - Refined `trophy` SVG path in `src/ui/icons.ts` (curved rim, highlight stripe, wider handles, tiered base).
  - Fixed QA audit regressions: `.seg-tabs` changed from 3-column to 4-column grid + podium bottom spacing (`src/styles/subpages.css`), empty Daily podium labels changed to `Open` (`src/ui/screens/social.ts`), seamless cosine-feathered portraits eliminating vertical streak columns, and `home-bike-3d.ts` camera framing/shadow opacity (`0.42`) tuned so `Aero Glide 160` sits cleanly between `Streak Race` and the `Equipped` + `Daily Challenge` dock.
- **Verification:** `npm run build` **`PASS` (`1.21s`)**, `asset_report.py` **`"ok": true`**, Playwright QA (`1280×720` & `390×844`) **`0` console/page errors** with visual audit verifying horizontal Cargo bikes, trophy icon, Daily Leaderboard, Nha Trang/HCMC seams, and `390×844` HUD.

### Entry 58 — Polish & Player Depth Pass: 16 Painterly Backdrops, Obstacles Icons, EN/VI i18n, 1–3 Stars, Quests, 7-Day Login, Daily Share/UPDATE, Mechanic SFX & WCAG Audit (`2026-12-29`)
- **Problem / Goal:** Complete sections 2 & 3 polish items: cohesive painterly vistas across all 16 cities, accurate `Obstacles` tutorial icons, bilingual EN/VI toggle, mechanic-specific SFX + HUD quick mute, 1–3 star ratings, 7-day login calendar + 3 daily quests, Daily Challenge Share & best-score `UPDATE` RLS policy, smoothed L11–20 difficulty curve, WCAG keyboard/ARIA audit, fresh `docs/mockups/*.webp`, and `game-docs` validation.
- **Changes:**
  - Generated 6 more bespoke painterly morning vistas (`hoian`, `sapa`, `halong`, `cantho`, `dalat`, `ninhbinh`) — bringing the game to **12/16 bespoke AI vistas** — and created 4 distinct mirrored, color-graded painterly variants (`quynhon`, `catba`, `condao`, `phongnha`) when `image-generator` hit HTTP 503/429 (recorded transparently in `public/assets/spritesheet/asset-manifest.json` `v2.2.0`).
  - Added inline SVGs (`signal`, `tarp`, `padlock`, `star`, `starEmpty`, `share`, `globe`, `calendar`, `quest`) in `src/ui/icons.ts` and replaced placeholder `Obstacles` icons in `src/ui/tutorial.ts`.
  - Built typed EN/VI localization (`src/ui/i18n.ts`), bottom nav + Home + Settings + Tutorial + Result modal translations, and Language toggle buttons inside both Settings screens.
  - Added `src/state/progression.ts` & `src/ui/screens/rewards-modal.ts`: 1–3 star scoring (`levelStars` shown in Journey cards & Win modal), 7-day login calendar (Day 7 spans 2 cols for balanced 4+4 grid), 3 UTC-resetting Daily Quests, and `formatDailyShareText`.
  - Applied migration `006_daily_challenge_update.sql` live on Supabase `llzkusczctwnraxnjiej` (`Users update own daily challenge score`) and upgraded `submitDailyChallengeScore` in `src/services/clans-api.ts` to PATCH personal-best scores (`fewer moves` / `faster duration`).
  - Added `playKeyUnlock()`, `playSignalFlip()`, `playTarpReveal()`, `playStarChime()`, pitch-jittered `playExit()`/`playLand()` in `src/audio/sfx.ts`, plus `#btn-gameplay-mute` quick mute toggle in the gameplay HUD.
  - Rebalanced Levels 11–20 via `tune_levels_11_25.py` against the real solver (`L11: 0.0% → 4.2%`, `L12: 3.8% → 2.2%`, `L13: 1.2%`, `L14: 4.2%`, `L15: 1.0%`, `L16: 0.7%`, `L17: 5.0% → 0.3%`, `L18–20: 0.3–0.7%`).
  - Added global WCAG `:focus-visible` (`3px solid #facc15`) & `prefers-reduced-motion` rules in `src/styles/base-layout.css`, verified zero unlabeled buttons and zero dialogs missing ARIA labels, and fixed all QA polish notes (`home.equipped` VI localization, compact `Streak Race` + centered `Rewards` pill, crisp blue waves / red X on `soundOn`/`soundOff`, Day 7 grid span, mobile `390×844` Mute/Settings breathing room, and `home-bike-3d.ts` front-tire clearance).
  - Refreshed all 6 optimized WebP captures in `docs/mockups/*.webp` (`216.1 KB` total) and updated `README.md` captions.
- **Verification:** `npm run build` **`PASS` (`1.64s`)**, `npm run solve` **25/25 `SOLVABLE`** + invariants **`PASS`**, `npm run test:unit` **`23/23 PASS`**, `npm run test:backend` **`13/13 PASS`**, `npm run test:e2e` **`4/4 PASS` (`29.1s`)**, `check_docs.py --gdd DESIGN_SYSTEM.md` **`0 errors, 0 warnings`**, Playwright WCAG + 9-screenshot QA **`ERRORS: []`**, `unlabeledButtons: []`, `dialogsMissingAria: []`.

### Entry 59 — Standalone 24/7 Ops & Game Progress Dashboard (`2026-12-29`)
- **Problem / Goal:** Add a standalone zero-cost 24/7 dashboard tracking live service uptime/latency, GitHub Actions workflows, open Issues/PRs, 25-level solver health, and live Supabase player telemetry without inflating the game bundle.
- **Changes:**
  - Applied migration `supabase/migrations/007_ops_dashboard.sql` live on Supabase `llzkusczctwnraxnjiej` (`service_health_logs` public read-only RLS + indexes, non-PII `get_ops_summary()` & `get_level_funnel()` RPCs).
  - Deployed Edge Function `supabase/functions/health-check/index.ts` v1 (`ACTIVE`, `verify_jwt: false`, unconditional 30s DB rate-limit guard, 7-day log retention, optional `DISCORD_WEBHOOK_URL` / `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID` alerting).
  - Added `.github/workflows/ops-heartbeat.yml` (15-minute cron pinging `health-check`) and `scripts/export-dashboard-metrics.ts` (`npm run dashboard:metrics` → `public/dashboard-metrics.json`, 25/25 levels).
  - Configured Vite multi-page build (`vite.config.ts`: `index.html` + `dashboard.html`), keeping game bundle completely separate (`dist/dashboard.html` `4.97 kB`, `dashboard-*.css` `6.59 kB`, `dashboard-*.js` `13.95 kB`).
  - Built modular UI under `src/dashboard/` (`dashboard.css`, `data-sources.ts`, `charts.ts`, `main.ts`) with pure-SVG uptime bars, latency sparkline, 25-level difficulty chart, funnel bars, EN/VI toggle, 60s auto-refresh, and live probe button.
  - Added schema/Edge Function assertions in `tests/backend/supabase-schema.test.ts` (`14/14 PASS`) and linked the dashboard in `README.md`.
- **Verification:** `npm run build` **`PASS` (`1.30s`)**, `npm run test:backend` **`14/14 PASS`**, `npm run test:unit` **`23/23 PASS`**, live `health-check` probe verified (`vercel_web` `200/481ms`, `github_pages` `200/232ms`, `supabase_api` `401/13ms`, `levels_bucket` correctly flagged `400` pending JSON upload), Playwright desktop (`1280×800`) & mobile (`390×844`) **`DASH_ERRORS: []`**, `DASH_MOBILE_OVERFLOW_X: false`, EN→VI verified (`Dịch vụ Live 24/7 & Uptime`).

### Entry 60 — Playtest Fixes: 56→3 Request Boot Stall, Toast Click Block & Mobile Landscape Layout (`2026-12-29`)
- **Problem / Goal:** `/webapp-testing` + `/web-game-playtest` caught 3 real bugs across live deployed sites and multi-viewport local playtests:
  1. **Critical live Splash freeze (`Loading... 88%`, >35s timeout on both Vercel & GH Pages):** `preloadThemeImages()` eagerly downloaded all 16 `bg-*.webp` (~1.8 MB), `sprites.load()` preloaded all 14 SVG fallbacks before `atlas.json`, and `main.ts` blocked Splash on all 25 `level-*.json` files (~56 simultaneous requests jamming browser connections).
  2. **Toast swallowing clicks:** `.toast` sat at `bottom: 78px` (`z-index: 80`) without `pointer-events: none;`, covering and intercepting clicks on `#btn-tutorial-play` (`Got It · Play!`) right after claiming a Daily Reward.
  3. **Mobile landscape `844×390` clipping:** `.home-stage-spacer { min-height: 200px; }` pushed `#btn-home-play` off the bottom edge (`y=432.95 > 390`).
- **Fixes:**
  - `src/render/theme-backdrop.ts`: switched to lazy per-theme image loading (`getOrLoadThemeImage`).
  - `src/render/spritesheet.ts`: load `atlas.json` + `vehicles.png` first; warm only missing SVG keys (`bike-2-*`) in the background.
  - `src/main.ts`: block Splash only on `sprites.load()` + `loadManifest()`; warm 25 `level-*.json` files in the background after entering Home.
  - `src/styles/settings.css`: moved `.toast` to `top: 72px` with `pointer-events: none;`.
  - `src/styles/home.css`: added `@media (max-height: 520px)` compact row layout for `Play` + `Daily Challenge` and `min-height: 28px` spacer.
  - `scripts/check-live-web.mjs`: aligned Level 1 tap coordinates to current board grid (`cols=[0.24,0.41,0.59,0.76]`, `rows=[0.48,0.31,0.15]`).
- **Verification:** `npm run build` **`PASS` (`1.60s`)**, deep interactive playtest **14/14 checks `PASS`** (`errors: []`, `failedRequests: []`: EN↔VI, 7-day login `450→510`, quick Mute, non-blank canvas, Level 1 win `3/3` stars, Level 2 Shuffle/Restart, Journey star+unlock, `1024×600`, `844×390`, 24/7 dashboard desktop + mobile 2-col), `npm run test:e2e` **`4/4 PASS` (`29.4s`)**.

### Entry 61 — 24/7 Ops Console Visual & UX Redesign (`2026-12-29`)
- **Problem / Goal:** Replace the generic translucent blue-glass card layout (`Fredoka` display heading, 5-card orphan KPI row, nested cards, glowing status dot, rainbow bar chart, unlabelled latency zig-zag) with a crafted, Bike Match-specific operations console grounded in `/unslop`, `/ui-ux-pro-max`, `/frontend-design`, and `/impeccable`.
- **Changes:**
  - **Visual world & tokens (`src/dashboard/tokens.css`, `layout.css`, `panels.css`, `dashboard.css`):** Shifted to a neutral warm tarmac-graphite ramp (`#0f1012` / `#121316` / `#17181c` / `#1f2126`) with one brand accent (Hanoi lane-marking amber `#e8a331`, `#111214` ink), toned semantic colors (`#4cc38a` / `#e5534b`), `IBM Plex Sans` (400–600, full Vietnamese diacritics) + `IBM Plex Mono` (`tabular-nums`), zero `backdrop-filter` blur, zero glowing halos, zero nested cards, and zero one-sided border stripes.
  - **App shell (`dashboard.html`, `src/dashboard/main.ts`):** Added a slim `224px` persistent left rail with flat 3-lane geometric brand mark (`src/dashboard/icons.ts`), scroll-spy active section links, live status footer + 60s countdown bar, collapsing into a clean sticky top nav below `1080px` and a 2-row sticky mobile bar below `600px`. Fixed the 5-card orphan bug using a single hairline-divided 5-column metric band (desktop) / `2-col` with spanning hero cell (mobile).
  - **Actionable ops & Bike Match signature (`src/dashboard/charts.ts`, `levels-view.ts`, `i18n.ts`):** Added an actionable Incident Banner for degraded endpoints (`HTTP 400` remediation guidance), uniform hairline service rows with 20-tick lane-tape uptime history, a gridded smooth SVG latency chart (Peak / Median / Latest + focusable/hoverable probe points), a wide 25-level Vietnam solver curve (`Win rate` / `Min moves` / `States` switcher, chapter dividers, interactive hover & keyboard tooltips), searchable/filterable/sortable level ledger featuring Bike Match's signature **7-slot dock usage ticks**, and full EN/VI translation coverage across all labels and empty states.
- **Verification:** `npm run build` **`PASS` (`1.84s`, `dist/dashboard.html` `10.54 kB`, `dashboard-*.css` `18.93 kB`, `dashboard-*.js` `38.31 kB`)**, `impeccable detect --json --changed` **`[]`** (0 findings), `npm run test:backend` **`14/14 PASS`**, `npm run solve` **`SOLVABLE` across 25/25 levels + Undo/Booster invariants `PASS`**, Playwright multi-viewport QA (`1440×900`, `1024×768`, `390×844`, EN & VI, chart mode switch, chapter filter `grandRows=15`, hover tooltip visible, **`overflow: false`**, **`unlabeledButtons: 0`**, **`ERRORS: []`**).

### Entry 62 — OWASP Top 10:2025 Security Audit & Full Ops Dashboard RBAC (`2026-12-29`)
- **Problem / Goal:** Harden the 24/7 Ops Console and Supabase backend with strict server-enforced RBAC (`viewer` | `operator` | `owner`), audit logging, Edge Function authentication, CORS allowlisting, CSP/HTTP security headers, and OWASP Top 10:2025 controls.
- **Findings & Fixes Applied:**
  - **A01 Broken Access Control (`supabase/migrations/008_rbac_and_security_hardening.sql`):**
    - Created `public.ops_user_roles` (no client writes) and append-only `public.ops_audit_logs` (read by `operator`/`owner`).
    - Added `public.has_ops_role(text[])` and `public.get_my_ops_role()` rejecting `anon` and `is_anonymous = true` JWTs without ever trusting user-editable `user_metadata`.
    - Locked down `public.service_health_logs` (`SELECT` revoked from `anon`, policy altered to ops roles only), `get_ops_summary()`, and `get_level_funnel()` (revoked from `public`/`anon`, explicit `42501` role check inside bodies).
    - Added owner-only `admin_list_ops_users()` and `admin_set_ops_role()` with last-owner protection and audit trail.
    - Closed `clan_members` self-elevation (live `BEFORE INSERT OR UPDATE` trigger `guard_clan_member_privileges()` + strict `INSERT`/`DELETE` policy in `008` migration; direct RPC execute revoked on trigger).
  - **A01 / A06 / A10 Edge Functions (`health-check` v2, `verify-win` v6, `verify-receipt` v5 deployed `ACTIVE`):**
    - `health-check` requires constant-time `x-ops-cron-secret` (`OPS_CRON_SECRET`, `>=24` chars) OR verified non-anonymous `operator`/`owner` JWT; rejects `GET` (`405`) and unauthenticated `POST` (`401`), logs allowed/denied probes to `ops_audit_logs`.
    - Replaced wildcard `Access-Control-Allow-Origin: *` with strict `ALLOWED_ORIGINS` allowlist and removed raw `String(err)` responses across all 3 Edge Functions.
  - **A02 Security Misconfiguration (`vercel.json`):** Added strict CSP (`object-src 'none'`, `frame-ancestors 'none'`, zero `unsafe-inline`/`unsafe-eval`), `Cache-Control: no-store` on `/dashboard.html`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `HSTS`, and `Permissions-Policy`. Replaced inline `style="width:..."` funnel bars in `src/dashboard/charts.ts` with pure SVG rects.
  - **A03 / A05 / A07 Frontend & CI (`src/dashboard/auth.ts`, `access-panel.ts`, `data-sources.ts`, `main.ts`, `.github/workflows/ops-heartbeat.yml`, `supabase-deploy.yml`):**
    - Added fail-closed Tarmac-Amber Sign-In & Access Denied (`403`) gate using isolated `sessionStorage` (`bike_match_ops_session_v1`), automatic refresh/logout token revocation, zero client-side role caching, `sanitizeExternalUrl()` on all external links, role-gated `Run probe` & Access/Audit UI.
    - Hardened `ops-heartbeat.yml` to pass `OPS_CRON_SECRET` via `env:` header without shell interpolation, and added `permissions: contents: read` + `health-check` deploy to `supabase-deploy.yml`.
- **Verification:** `npm run test:backend` **`19/19 PASS`** (new `tests/backend/rbac-security.test.ts`), live `POST /functions/v1/health-check` (no creds) → **`HTTP 401`** with exact allowlisted CORS header, `GET` → **`HTTP 405`**, Supabase `get_advisors` confirms `get_ops_summary()` & `get_level_funnel()` removed from `anon_security_definer_function_executable`, Playwright Auth Gate QA (`1440×900` EN/VI + `390×844`: `gateVisible: true`, `appHidden: true`, `overflow: false`, `ERRORS: []`).
- **Remaining Owner / Follow-up Items:** Bootstrap first `owner` row in Supabase SQL Editor, set `OPS_CRON_SECRET` in both Supabase Edge Function secrets and GitHub Actions Secrets, enable Supabase HaveIBeenPwned leaked password protection, and plan future refactor to remove direct client writes to economy columns (`coins`, `score`, `no_ads_owned`, `tour_pass_owned`) in `cloud-save.ts`.

### Entry 63 — Full Admin & RBAC E2E Verification + Tooltip & Mobile Header Polish (`2026-12-30`)
- **Problem / Goal:** Run end-to-end functional & security tests across the live Vercel deployment and all RBAC states (`unauthenticated`, `403 denied` regular player & anonymous guest, `viewer`, `operator`, `owner`, XSS & URL sanitization).
- **Bugs Found & Fixed:**
  - **SVG chart tooltip prematurely dismissed (`src/dashboard/main.ts`):** `pointerout`/`focusout` fired when moving across child shapes inside `<g data-tip-kind>`, and a `0.4px` browser alignment scroll triggered `scroll` → `hide()`. Fixed by checking `!h.contains(relatedTarget)` and ignoring micro-scrolls `<= 12px` relative to `shownAtY`.
  - **Mobile `390px` header crowding (`src/dashboard/layout.css`):** Hid `#countdown-label` below `600px` and added `6px` gap inside `.sidebar-meta` so `owner`, `Sign out`, and `EN/VI` breathe cleanly.
  - **Select padding (`src/dashboard/panels.css`):** Added `padding: 0 28px 0 12px` on `.role-form select` so the dropdown chevron sits comfortably.
- **Verification:**
  - **Live Vercel (`https://bikematch-trafficpuzzle.vercel.app/dashboard.html`):** All security headers verified (`CSP` w/ zero `unsafe-inline`, `Cache-Control: no-store`, `X-Frame-Options: DENY`, `nosniff`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`); Auth Gate visible with `#dash-app` hidden and **0 console/CSP errors**; `POST /functions/v1/health-check` (no creds) → **`HTTP 401`**, `GET` → **`HTTP 405`**; live `public.ops_user_roles` currently has **0 rows** (awaiting owner bootstrap SQL).
  - **Playwright RBAC Matrix (all functional checks `PASS`):** Unauth gate + generic bad-password error + EN/VI toggle; regular player & anonymous guest blocked at `403 Access denied` (0 ops fetches); `viewer` read-only (`Run probe` & `Access` hidden, Incident banner, 20-tick tape, latency chart, `Win rate`/`Min moves`/`States` switch, hover tooltip, search `"Hoi An"`=2, filters `Grand tour`=15 & `Classic`=6, sort, Auto toggle, SVG funnel w/ 0 inline `style=`, XSS & `javascript:` URL blocked); `operator` (`Run probe` sends Bearer JWT, Audit log visible, role form hidden, audit XSS escaped); `owner` (grant `operator`, revoke `viewer`, `cannot_remove_last_owner` guard, VI mode, `390×844` zero overflow, `Sign out` revokes & wipes `sessionStorage`).


## Entry 64 — Ops Console Level Analytics v2, Visual Level Editor, Audit Log Filter, RBAC E2E & Module Splits (`2026-12-30`)
- **Database & Edge Functions (LIVE on Supabase `llzkusczctwnraxnjiej`):**
  - Applied Migration `009_level_attempts_and_publish.sql`: `public.level_attempts` (`win`/`fail`/`abandon`, RLS enabled, `anon` revoked) and `public.get_level_funnel_v2()` (`clears`, `fails`, `abandons`, `drop_off_pct`, `avg_moves`, `avg_duration_sec`, `first_try_clears`; guarded by `has_ops_role()`, `anon` revoked).
  - Deployed **`publish-level` v2 (`ACTIVE`, `verify_jwt: true`, live unauth `HTTP 401` verified)**: fixed initial schema mismatch to match `src/core/types.ts` & `getBikeCells` (`up`/`down`/`left`/`right`, `hiddenColor: boolean`, `lockedByKey: boolean`, `levelFile` ID match, garage exit bounds check), writes JSON + sorted `manifest.json` to bucket `levels`, upserts `remote_levels`, and logs `ops_audit_logs`.
  - Updated `.github/workflows/supabase-deploy.yml` to deploy `publish-level`.
- **Client Telemetry, GLB Validator & Module Splits:**
  - Added `recordLevelAttempt()` (`src/services/cloud-save.ts`, re-exported via `backend-client.ts`) wired into `result-modal.ts` (`win`/`fail`) and `gameplay-controller.ts` (`abandon` on restart).
  - Added `npm run validate:glb` (`scripts/validate-glb-models.mjs`) + `public/assets/models/README.md` (no fake `.glb` assets; procedural bikes stay active until artist/CC0 `.glb` files are added).
  - Split oversized renderers & dashboard coordinator below `< 500` lines: `bike-loft-3d.ts` (`295`), `bike-parts-3d.ts` (`323`), `bike-models-classic-3d.ts` (`353`), `bike-models-sport-3d.ts` (`262`), `game-view-anim.ts` (`252`), `game-view.ts` (`491`, unused imports removed), `services-view.ts` (`110`), `ui-helpers.ts` (`83`), `src/dashboard/main.ts` (`458`).
- **Ops Console Upgrades & Visual QA Fixes:**
  - Localized latency chart axis labels (`Oldest`/`Latest` ↔ `Cũ nhất`/`Mới nhất`).
  - Added Audit Log search box + filter chips (`all`/`allowed`/`denied`/`error`/`health_probe`/`ops_role_*`/`level_publish`) in `access-panel.ts`.
  - Upgraded `levels-view.ts` to consume `get_level_funnel_v2()` (`Clears`, `Drop-off %`, `Avg moves (Δ vs minMoves)`, `First-try %`, `Avg time`).
  - Built `operator`/`owner`-only Visual Level Editor & Validator (`src/dashboard/level-editor.ts`, `level-editor.css`, hidden for `viewer`, zero inline styles for strict CSP).
  - Visual QA subagent caught a CSS specificity bug where `.ed-cell` overrode `.ed-c-*` colors, leaving all editor bikes flat dark grey; fixed via `.ed-cell.ed-c-*` plus mobile nav right-edge scroll fade, stacked `Đếm màu` row, balanced mobile editor button grid, mobile toast repositioning + dismissal on EN/VI toggle, VI color names, `Phủ bạt?`, taller JSON textarea, and improved scroll-spy nav threshold. Re-verified `PASS` across all regenerated desktop (`1440×900`) & mobile (`390×844`) screenshots.
- **Blocked / External Capacity Limit:**
  - 4 bespoke AI vista generation attempts (`Quy Nhon`, `Cat Ba`, `Con Dao`, `Phong Nha`) returned `HTTP 503 Unavailable` (`gemini-nano-banana-3` no capacity). Existing distinct painterly graded variants stay active (`12/16` bespoke AI vistas).
- **Verification Results:**
  - `npm run build` (`tsc && vite build`): **PASS** (`1.73 s`, 0 errors)
  - `npm run solve`: **25/25 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS**
  - `npm run validate:glb`: **PASS** (`0` drop-in models)
  - `npm run test:unit`: **23/23 PASS** (`7` files, `1.94 s`)
  - `npm run test:backend`: **21/21 PASS** (`3` suites, incl. Migration `009` & `publish-level` RBAC tests)
  - `npm run test:e2e:admin` (`playwright.admin.config.ts` + `tests/e2e/dashboard-rbac.spec.ts`): **5/5 PASS** (`6.6 s`)
  - `npm run test:e2e`: **4/4 PASS** (`31.1 s`)
  - Live `POST .../functions/v1/publish-level` (no auth): **`HTTP 401`**; Supabase security advisor confirms `get_level_funnel_v2()` is NOT executable by `anon`.


## Entry 65 — Live Browser QA & Multi-Viewport Playtest Fixes (`2026-12-30`)
- **Live Browser QA (`https://bikematch-trafficpuzzle.vercel.app/` & `/dashboard.html`):**
  - Splash → Home 3D showroom (`Metro Cub 99`) over Hoan Kiem Lake portrait backdrop rendered cleanly with zero broken textures or console errors.
  - Level 1 interactive play confirmed unblocked front bikes enter dock tray and match-3 triplet clears (`510 → 525` coins).
  - `/dashboard.html` fail-closed RBAC auth gate verified with clean EN ↔ VI switching (`Sign in to ops console` ↔ `Đăng nhập bảng điều hành`) and zero console/page errors.
- **Multi-Viewport Playtest Defects Caught & Fixed (`1280×720`, `1024×600`, `390×844` portrait, `844×390` landscape):**
  - **Mobile landscape `844×390` severe canvas squash (CRITICAL):** `GameCanvasView.refreshSize()` had `rect.height >= 280`, freezing `viewH` on short landscape screens and squashing the board/dock. Lowered guard to `rect.width >= 160 && rect.height >= 120`, made `computeMetrics()` height-aware (`isCompactH = viewH < 340`), and added compact `@media (max-height: 460px)` booster row / HUD styling in `src/styles/gameplay.css`.
  - **Short laptop `1024×600` Home CTA clipping (HIGH):** Added `@media (max-height: 680px)` layout rules in `src/styles/home.css` (side-by-side `Level 1` + `Daily Challenge` grid, tighter spacer/nav padding) so both CTAs sit completely above the bottom nav bar.
  - **Level 10 HUD truncation & `390px` margins (MEDIUM/LOW):** Switched gameplay pill to compact `L10 · Can Tho` when `innerWidth <= 440 || innerHeight <= 460` (`src/ui/controllers/gameplay-controller.ts`), and added side margins to `.stage` / `.booster-bar` and board `availBoardW`.
  - **Dashboard missing-env UX (LOW):** Disabled `#btn-auth-submit` and `#btn-auth-google` visually when Supabase env variables are missing (`src/dashboard/main.ts`).
- **Verification Results:**
  - `npm run build` (`tsc && vite build`): **PASS** (`1.63 s`)
  - 4-viewport loopback playtest (`with_server.py` + Playwright): **10/10 PASS**, `0` page/console/HTTP errors, re-verified visually via read-only QA subagent (`PASS` across `1280×720`, `1024×600`, `390×844`, `844×390`, and `/dashboard.html` missing-env gate).
  - `npm run solve`: **25/25 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS**
  - `npm run test:unit`: **23/23 PASS** (`1.97 s`)
  - `npm run test:backend`: **21/21 PASS** (`0.15 s`)
  - `npm run test:e2e:admin`: **5/5 PASS** (`7.1 s`)
  - `npm run test:e2e`: **4/4 PASS** (`28.5 s`)


## Entry 66 — Two-Axis `/code-review` Fixes (`120cb24` vs `0477620`) & iPhone SE QA (`2026-12-30`)
- **Two-axis `/code-review` findings fixed (`Standards` + `Spec`):**
  - **`BoardMetrics.trayPad` propagation (Standards & Spec HIGH):** Added `trayPad` to `BoardMetrics` (`src/render/board-types.ts`) and replaced all 4 hardcoded `const trayPad = 9;` sites (`board-types.ts#getDockSlotCenter`, `game-view.ts#hitTestReserveSlot`, `board-trays.ts#renderReserveRow`, `board-trays.ts#renderDockTray`) so compact `trayPad = 5` slots stay centered instead of shifting `+4px` into the tray border.
  - **Continuous height-budgeted `computeMetrics()` (Spec HIGH):** Removed the `340px` cliff and enforced a smooth tray region budget (`maxTrayRegion` + `reserveGap` + `bottomPad`) so board, dock tray, and optional reserve bay never overlap on short or mid-short viewports.
  - **Cell-scaled overlays (Spec MEDIUM):** Scaled key badges, padlocks, signal countdown chips, and garage count/dot badges proportionally to `cellSize` (`src/render/board-mechanics.ts`, `src/render/board-trays.ts`), eliminating key-over-signal overlap on `844×390`.
  - **Compact landscape HUD & booster icons (Spec Partial):** Shrunk `.resource-pill`, `.btn-icon` (`34×34px`), and `.booster-tile svg` (`26×26px`) under `@media (max-height: 460px)` in `src/styles/gameplay.css`, and removed unused `.booster-name` rules.
  - **Narrow phone `Home` safety & CSS cleanup (Spec MEDIUM + Standards):** Scoped the 2-column Play/Daily rule to `@media (max-height: 680px) and (min-width: 420px)` with ellipsis, added `@media (max-height: 700px) and (max-width: 419px)` so iPhone SE (`375×667`) keeps `Metro Cub 99 Equipped` on one line above `Level 1` & `Daily Challenge` with zero clipping, and removed redundant rules inside `@media (max-height: 500px)` (`src/styles/home.css`).
  - **HUD label helper, resize sync & wider mobile pill (Standards + Spec MEDIUM/LOW):** Extracted `formatLevelLabel()` and added a `resize` listener in `src/ui/controllers/gameplay-controller.ts`, and widened `#gameplay-level-display` `max-width` to `132px` on `<= 440px` (`src/styles/base-layout.css`).
  - **Dashboard disabled auth controls (Spec LOW):** Updated `.btn:disabled` to `cursor: not-allowed`, added `:not(:disabled)` to `:hover`/`:active` (`src/dashboard/layout.css`), and added missing-env guards inside `#auth-form` submit & `#btn-auth-google` click (`src/dashboard/main.ts`).
- **Verification Results:**
  - `npm run build`: **PASS** (`1.42 s`, `0` errors)
  - 5-viewport loopback playtest (`1280×720`, `1024×600`, `390×844`, `844×390`, `375×667` iPhone SE, `/dashboard.html`): **11/11 PASS**, `0` console/page/HTTP errors, visually verified via QA subagent (`PASS` on all shots; minor non-blocking `1–2px` flush top border on `844×390`).
  - `npm run solve`: **25/25 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS**
  - `npm run test:unit`: **23/23 PASS**
  - `npm run test:backend`: **21/21 PASS**
  - `npm run test:e2e:admin`: **5/5 PASS** (`6.4 s`)
  - `npm run test:e2e`: **4/4 PASS** (`24.8 s`)
- **Known pre-existing judgement note (not refactored in this fix commit):** `src/ui/controllers/gameplay-controller.ts` is `568` lines (above `< 500` `SHOULD` soft cap).


## Entry 67 — Levels 26–30, Cat Ba & Phong Nha AI Vistas, PWA Service Worker, 3D Grounding & `< 500`-Line Splits (`2026-12-30`)
- **Content & Art (`14/16` bespoke AI vistas, `30/30` levels):**
  - Added **Levels 26–30** (`level-26.json` .. `level-30.json`: *Quy Nhon, Cat Ba, Con Dao, Phong Nha, Hanoi Encore*, mirrored & color-shifted from validated Grand Tour templates), updated `public/levels/manifest.json`, exported `public/dashboard-metrics.json` (`30/30`), and made Ops Console level counts/chapter dividers dynamic (`dashboard.html`, `src/dashboard/charts.ts`, `src/dashboard/i18n.ts`).
  - Upgraded **Cat Ba** & **Phong Nha** to bespoke AI painterly vistas (`src/assets/bg-{catba,phongnha}{-portrait,}.webp`, `720×1280` / `1200×800`, visually verified `PASS`: zero text/watermarks/artifacts), updated `public/assets/spritesheet/asset-manifest.json` (`v2.3.0`). *Quy Nhon* & *Con Dao* returned `HTTP 503 Unavailable` (`gemini-nano-banana-3` no capacity) and were not retried in a loop.
- **PWA & P1 Helper:**
  - Added security-scoped Service Worker (`public/sw.js`) caching app shell/levels network-first and hashed `/assets/*` cache-first while strictly bypassing `/dashboard.html`, `/dashboard-metrics.json`, and all cross-origin APIs (Supabase/GitHub). Updated `public/manifest.webmanifest` and registered `./sw.js` in production inside `src/main.ts`.
  - Added `scripts/upload-levels-to-supabase.mjs` (reads `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` from env) to upload all 30 level JSONs + `manifest.json` to bucket `levels` in one command.
- **3D Grounding, Scroll-Spy & `< 500`-Line Module Splits:**
  - Tuned `src/render/home-bike-3d.ts` (stronger contact shadows `0.54`/`0.86`/`0.94`, `baseY = 0.22/0.24`, `camY = 1.54/1.56`) + Hanoi patio backdrop position (`50% 90%` in `src/styles/home.css`) so the 3D *Metro Cub 99* clears the `Equipped` pill on all viewports and reads as grounded on the stone patio on desktop `1280×720` & `1024×600`.
  - Improved `bindNavHighlight()` in `src/dashboard/ui-helpers.ts` (`hashchange`, `resize`, rAF throttling, `80px` bottom threshold, `42%` anchor).
  - Split `src/dashboard/level-editor.ts` (`367`) + `level-editor-model.ts` (`162`) and `src/ui/controllers/gameplay-controller.ts` (`< 480`) + `gameplay-hud.ts` + `gameplay-boosters.ts` (`93`) strictly below the `500`-line soft cap.
- **Verification Results:**
  - `npm run build` (`tsc && vite build`): **PASS** (`1.49 s`, `0` errors)
  - `npm run solve`: **30/30 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS** (L26–30: `24/27/30/33/36` `minMoves`, `5.0%/0.4%/0.4%/0.0%/0.2%` random win rates)
  - `npm run validate:glb`: **PASS**
  - `npm run test:unit`: **23/23 PASS** · `npm run test:backend`: **21/21 PASS**
  - `npm run test:e2e:admin`: **5/5 PASS** · `npm run test:e2e`: **4/4 PASS**
  - 5-viewport playtest (`1280×720`, `1024×600`, `390×844`, `844×390`, `375×667`, `/dashboard.html`): **11/11 PASS**, `0` console/page/HTTP errors; QA subagent re-verified `PASS` across `01`, `04`, `09`, `07`, and both new AI vistas.


## Entry 68 — SemVer Release Tagging (`v0.1.0`..`v0.6.0`), `CHANGELOG.md` & In-App Version Badges (`2026-12-30`)
- Bumped `package.json` to `0.6.0`, injected `__APP_VERSION__` and `__GIT_SHA__` via `vite.config.ts` (`define`) + `src/vite-env.d.ts`, and rendered the running version/SHA inside both Game Settings (`#app-version-label`) and Ops Console footer (`#dash-version-badge`).
- Created `CHANGELOG.md` documenting verified milestone history `v0.1.0`..`v0.6.0`, linked from `README.md`, and codified §4 SemVer release tagging inside `.agents/rules/workflow-and-git.md`.
- Tagged 6 annotated Git releases on real milestone commits (`v0.1.0` `fdf214f`, `v0.2.0` `472d32c`, `v0.3.0` `1bdd7a8`, `v0.4.0` `154a17f`, `v0.5.0` `6fa12d3`, `v0.6.0` on release commit) and pushed `origin main --tags`.

## Entry 69 — Full 6-Bike 3D Geometry Audit & Fixes (`2026-12-30`)
- **Trigger:** User reported geometry defects on the purple **Bella Cargo** (`vespa`) 3D showroom scooter (floating headlight/headset, floating front seat edge, detached exhaust, flimsy cargo rack & flat CVT block). Rebuilt *Bella Cargo* and ran a full 2-round pixel-level visual QA audit across all 6 showroom motorcycles (plus left-side profile and true rear-3/4 views of *Bella Cargo*).
- **Shared Helpers (`src/render/bike-parts-3d.ts`, `src/render/bike-geometry-3d.ts`):**
  - Added and re-exported `makeStrut(p1, p2, radius, mat, segs)` for exact endpoint-anchored tubular frame/rack/bracket struts, and slightly thickened `makeSideStand` (`0.014` radius).
- **Sport Lineup (`src/render/bike-models-sport-3d.ts` — `395` lines):**
  - **Bella Cargo (`purple` / `vespa`):** Added flared sculpted purple steering column neck + subtle chrome trim ring (removed sky gap and lollipop pinch), extended rear body tub forward beneath a matte-black seat pan and lowered flush brown saddle, replaced the flat rectangular CVT brick with a rounded tapered `makeLoftedShell` CVT housing + brushed-alu clutch/variator caps + twin rear shocks + tucked exhaust header, lowered the cargo rack snugly over the tail with **4 anchored tubular chrome struts**, side grab-rails, lower chrome band, side + rear clasps, and rear reflector bar, and aligned the front horncast/trailing-link fork.
  - **Apex ZX-10 (`green` / `ninja`):** Replaced the protruding flat black fairing box with flush angled metallic side-gill intake louvers + accent strake, replaced the UV-aliased `carbonMat` belly cylinder with a smooth satin `gunmetalMat` belly chin pan, sharpened the nose fairing + recessed ram-air intake, raked the windscreen (`-0.84`), and pulled twin LED headlights forward (`z=0.915`).
  - **Torino Cafe (`orange` / `cafe`):** Replaced the single curved U-loop with straight triangulated tubular red trellis frame struts via `makeStrut`, scaled up the engine bay (`1.12/1.16/1.12`), and added a solid steering head tube + twin headlight bracket stays.
- **Classic Lineup (`src/render/bike-models-classic-3d.ts` — `406` lines):**
  - **Veloce 155 (`red` / `exciter` — `CRITICAL` round-1 finding):** Lowered the floating handlebar/DRL mask (`barY=1.28 -> 1.15`, `yBot=1.14 -> 1.01`) onto a solid sculpted red neck shroud (eliminating the exposed white fork rods over open water), added swept front legshield side fairings + dark inner-shield backing + gunmetal belly pan closing the hollow gap behind the front wheel, sharpened the nose V-beak, and tucked twin LED headlights (`y=0.79, z=0.835`).
  - **Aero Glide 160 (`yellow`):** Widened the painted neck shroud behind the windscreen, replaced the flat upright visor with a raked tapered curved sport visor (`-0.78`), added a crisp center nose intake grille, and pulled twin LEDs forward (`z=0.835`).
  - **Metro Cub 99 (`blue`):** Softened the white front legshield upper curve with an extra loft station (`z=0.53`).
- **Global Shadow Polish (`src/render/home-bike-3d.ts`):**
  - Raised and shifted key sun light (`(1.8, 9.2, 4.4)`), widened `shadow.radius` (`3.2 -> 5.5`), and softened `ShadowMaterial` opacity (`0.54 -> 0.34`, `chassisAo 0.80`, `tireAo 0.90`) to eliminate the harsh dark sideways front-tire shadow blade on pale terrace stone while keeping tires firmly grounded.
- **Verification Results:**
  - `npm run build` (`tsc && vite build`): **PASS** (`1.68 s`, `0` errors)
  - `npm run solve`: **30/30 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS**
  - `npm run test:e2e`: **4/4 PASS** (`30.2 s`)
  - Round 2 visual QA across all **8 showroom views** (`bike-1-bella-cargo`, `bike-bella-left-side`, `bike-bella-rear-3q`, `bike-2-torino-cafe`, `bike-3-metro-cub-99`, `bike-4-veloce-155`, `bike-5-apex-zx-10`, `bike-6-aero-glide-160`): **8/8 PASS** (`0` `CRITICAL`, `HIGH`, or `MEDIUM` defects remaining).

## Entry 70 — Modularization Below 500 Lines, Live Supabase Audit & `v0.6.1` (`2026-12-30`)
- **Live Supabase Audit (`llzkusczctwnraxnjiej`, MCP read-only):**
  - Confirmed `service_health_logs` latest probe (`2026-12-30 06:05:56Z`): `vercel_web` (`200`), `github_pages` (`200`), `levels_bucket` (**`200 OK`**, resolved from earlier `400`), `supabase_api` (`401`, expected/healthy).
  - Confirmed `storage.objects` in `levels` holds **26 files** (`level-1.json`..`level-25.json` + `manifest.json`); `level-26.json`..`level-30.json` + updated `manifest.json` remain to be uploaded via `scripts/upload-levels-to-supabase.mjs`.
  - Confirmed `get_advisors(security)` flags `auth_leaked_password_protection` (`WARN` — HaveIBeenPwned disabled in Auth Dashboard).
  - Updated `docs/ROADMAP.md` to reflect the live state; user must configure `OPS_CRON_SECRET` (Supabase + GitHub), HaveIBeenPwned toggle, GitHub Supabase CI secrets/Auto-PR toggle, and upload L26–30 via env-based script.
- **Module Splits (100% Export-Compatible):**
  - `src/services/clans-api.ts` (`866` → thin barrel) split into `leaderboard-api.ts`, `clan-directory-api.ts`, `clan-hearts-api.ts`, and `clan-chat-api.ts`.
  - `src/main.ts` (`699` → `534`, well below `< 600` target) extracted Home screen/carousel/HUD/screen transitions into `src/ui/controllers/home-view-controller.ts`.
  - `src/render/home-bike-3d.ts` (`548` → `< 400`) extracted PBR materials & `PAINT_HEX` into `src/render/bike-materials-3d.ts`.
  - `src/ui/tutorial-demos.ts` (`517` → `< 400`) extracted canvas drawing helpers into `src/ui/tutorial-draw.ts`.
- **Landscape Polish & Patch Release (`v0.6.1`):**
  - Raised compact `boardMarginTop` (`16 → 19`) in `src/render/game-view.ts` for extra breathing room above the outer silver board border at `844×390`.
  - Bumped `package.json` to `0.6.1`, updated `CHANGELOG.md`, and tagged annotated release `v0.6.1`.
- **Verification Results:**
  - `npm run build` (`tsc && vite build`): **PASS** (`1.75 s`, `0` errors)
  - `npm run test:unit`: **23/23 PASS** · `npm run test:backend`: **21/21 PASS**
  - `npm run solve`: **30/30 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS**
  - `npm run test:e2e`: **4/4 PASS** (`29.6 s`)

## Entry 71 — Capacitor v6 Mobile Packaging (`android/` + `ios/`) & `v1.0.0` Final Release (`2026-12-30`)
- **Capacitor v6 Integration (`com.bikematch.trafficpuzzle`):**
  - Installed `@capacitor/core@6`, `@capacitor/android@6`, `@capacitor/ios@6`, `@capacitor/local-notifications@6.1.3`, and `@capacitor/cli@6` (matched cleanly to local Temurin JDK 17 and Android SDK `android-34` / `build-tools 34.0.0`).
  - Scaffolded native `android/` (`versionName "1.0.0"`, `allowBackup="false"`, `POST_NOTIFICATIONS`, deep-link `com.bikematch.trafficpuzzle://auth`, `#0F172A` adaptive icon background) and `ios/` (`MARKETING_VERSION = 1.0.0`, `CFBundleURLTypes`, `ITSAppUsesNonExemptEncryption = false`).
  - Added npm scripts `cap:sync`, `cap:android`, `cap:ios` and ignored binaries/keystores/`android/local.properties`/`dist-mobile/` in `.gitignore`.
- **Icons, Store Compliance & Cloud CI:**
  - Created `scripts/generate-mobile-icons.mjs` to rasterize `public/favicon.svg` into PWA PNG icons (`192×192`, `512×512`, `180×180` Apple touch icon), Android launcher/round/foreground icons (`mdpi`..`xxxhdpi`), monochrome `ic_stat_bike.png`, and iOS `1024×1024` opaque App Store icon; linked `apple-touch-icon.png` in `index.html` and PNG icons in `public/manifest.webmanifest`.
  - Added `public/privacy.html`, `public/terms.html`, `.github/workflows/mobile-build.yml` (cloud Android Debug APK + unsigned iOS Simulator archive), and `docs/MOBILE_RELEASE.md`.
- **Project Wrap-Up (`v1.0.0`):**
  - Bumped `package.json` to `1.0.0`, synced `CHANGELOG.md`, `README.md`, `docs/ROADMAP.md`, and `.agents/memory/MEMORY.md`, tagged `v1.0.0`, and pushed `origin main --tags`.
- **Verification Results:**
  - `npm run build`: **PASS** (`1.46 s`, `0` errors) · `npm run cap:sync`: **PASS** (`0.369 s`)
  - `android\gradlew.bat assembleDebug --no-daemon`: **BUILD SUCCESSFUL** (`dist-mobile/BikeMatch-TrafficPuzzle-v1.0.0-debug.apk`, **`11.48 MB`**, SHA-256 `9A217E4C9CBB60F604334F8AB432F5620736B312411DE40575C4FB968D1D7CD4`)
  - `npm run test:unit`: **23/23 PASS** · `npm run test:backend`: **21/21 PASS** · `npm run validate:glb`: **PASS**
  - `npm run solve`: **30/30 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS**
  - `npm run test:e2e`: **4/4 PASS** (`28.2 s`)

## Entry 72 — Con Dao Bespoke Vista (`15/16`), 6 Real GLB v2 Models & Levels 31–35 (`v1.1.0`, `2026-12-30`)
- **Con Dao Bespoke AI Vista (`15/16`):**
  - Generated bespoke *Con Dao* golden-morning archipelago backdrop (`image-generator`) and converted to `src/assets/bg-condao-portrait.webp` (`720×1280`, reframed with parapet edge at `y=565` so both tires & soft shadow sit squarely on flat pale sandstone pavers) and `src/assets/bg-condao.webp` (`1200×800`). Updated `asset-manifest.json` to `v2.4.0`.
  - *Quy Nhon* returned `HTTP 503 Unavailable` (`gemini-nano-banana-3` no capacity) — kept its distinct painterly variant and did not retry in a loop.
- **6 Real Binary glTF 2.0 Showroom Models (`public/assets/models/`):**
  - Exported all 6 sculpted in-house Three.js showroom motorcycles via `GLTFExporter` into binary glTF 2.0 `.glb` files (`blue` `965.1 KB`, `red` `797.3 KB`, `green` `737.1 KB`, `yellow` `834.0 KB`, `purple` `905.7 KB`, `orange` `1,057.8 KB`; `14.3k–21.6k` tris each) and registered them in `public/assets/models/manifest.json`.
  - `npm run validate:glb`: **6/6 OK**; runtime `GLTFLoader` verification confirmed `HTTP 200` on all 6 `.glb`s, `0` console/page errors, and **6/6 visual parity PASS** (clearcoat, chrome, smoked windscreens, LEDs, rotors, calipers, grounding).
- **5 Bespoke Levels 31–35 (`Grand Tour III`):**
  - Added distinct layouts: `level-31.json` (*Hoi An Lantern Crossroad*, opposing left/right locked garages, `minMoves=27`, `0.2%`), `level-32.json` (*Sa Pa Cloud Ridge Pass*, 3 alternating signals, `minMoves=30`, `0.6%`), `level-33.json` (*Ha Long Three-Key Karst Maze*, Gold/Cyan/Ruby vault, `minMoves=33`, `0.0%`), `level-34.json` (*Can Tho Floating Cargo Bridge*, 6 interlocking 2-cell Cargo haulers, `minMoves=30`, `0.0%`), `level-35.json` (*Ho Chi Minh City Skyline Finale III*, diamond obstacle grid + 36 bikes, `minMoves=36`, `0.0%`).
  - Updated `public/levels/manifest.json`, exported `public/dashboard-metrics.json` (`35/35`), updated `src/dashboard/i18n.ts` (`35` / `Grand tour 11–35`), bumped `package.json` / Android (`versionCode 2`, `1.1.0`) / iOS (`1.1.0`).
- **Verification Results:**
  - `npm run build`: **PASS** (`2.19 s`, `0` errors) · `npm run solve`: **35/35 `SOLVABLE`**, Undo `1,000` + Booster `300` **PASS**
  - `npm run validate:glb`: **6/6 OK** · `npm run test:unit`: **23/23 PASS** · `npm run test:backend`: **21/21 PASS**
  - Visual QA: **6/6 GLB bikes PASS** + **Con Dao terrace grounding PASS** (final reframed check)
