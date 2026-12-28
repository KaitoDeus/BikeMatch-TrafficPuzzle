# Development History (`HISTORY`)

> Technical milestones, design decisions, and major iterations of **Bike Match – Traffic Puzzle**.

---

## Stage 1: Core Engine, Data-Driven Levels & Solver (`9adee22` – initial commits)
- **Layered Architecture:** Isolated pure TypeScript game rules under `src/core/` (`types.ts`, `engine.ts`, `solver.ts`) with zero DOM, Canvas, or `localStorage` dependencies so the browser app and Node.js CLI (`src/solver/solve.ts`) share identical logic.
- **Data-Driven Levels:** Placed 6 levels (`public/levels/level-1.json` .. `level-6.json`) in `public/levels/` indexed by `manifest.json`, enabling zero-code level additions.
- **Solver Optimization (`npm run solve`):** Replaced naive BFS with a **Canonical Multiset Hash + Heuristic Best-First Search** capable of solving 24-bike levels in milliseconds, alongside 1,000-move Undo and 300-state Booster invariant checks.
- **AI Rules & Skills Setup:** Added architecture constraints in `AGENTS.md` and `.agents/rules/architecture-and-modularity.md` (later curated from 85 down to 25 focused skills documented in `AI_SKILLS.md`).

---

## Stage 2: Gameplay, Audio & Mobile UI (`b401ec6` → `995c5dd`)
- **Responsive HUD (`b401ec6`):** Fixed mobile level label wrapping and tuned `.toast` positioning.
- **30-Minute Heart Regen (`837dcf4`, `51f2206`):** Embedded white heart counts directly inside the heart icon and tracked a 30-minute regeneration timer (`HEART_REGEN_MS = 30 * 60 * 1000`).
- **8th Dock Slot Rule (`995c5dd`):** Scoped `extraSlotActive` + `consumeTemporaryExtraSlot` so the temporary slot applies for one bike selection before collapsing back to 7 slots.
- **Boosters & Economy:** Shipped 4 functional boosters (`Undo`, `Shuffle`, `Park 3`, `Magnet` locking Undo for fairness), synced Shop pricing, and added the one-time Starter Bundle.
- **Audio & Vietnam Landmarks:** Integrated BGM tracks (`src/assets/audio/`) and per-level landmark backdrops (*Hanoi, Da Nang, Hue, Nha Trang, Ho Chi Minh City*).

---

## Stage 3: 3D Showroom, Splash Screen & Profile (`c8692c9` → `07838ac`)
- **6 Fictional 3D Motorbikes (`c8692c9`, `2e5e9c0`):** Built initial PBR Three.js models (`Metro Cub 99`, `Veloce 155`, `Apex ZX-10`, `Aero Glide 160`, `Bella Cargo`, `Torino Cafe`) with metallic clearcoat lacquer and `RoomEnvironment` IBL.
- **Splash Artwork (`8ca764e`):** Added sunset trio artwork (`splash-bg.jpg`) without cartoon eyes.
- **Home Topbar & Full-Screen Profile (`e9a0f3a` → `07838ac`):** Made `.top-hud` transparent, centered Coin/Heart pills, added Profile avatar button, and built the full-screen Profile dialog (`src/ui/screens/profile-modal.ts`) with editable name and 6 stat tiles.
- **UI Polish (`23ca309`, `770e108`):** Removed `tabIconPop` bounce easing and fixed contrast/layout issues flagged in UI review.

---

## Stage 4: CI/CD Automation & Render Performance (`c3bdfb5`)
- **Repo Standards:** Added `.gitignore`, `LICENSE` (MIT), `CONTRIBUTING.md`, `README.md`, and GitHub Actions workflows (`.github/workflows/ci.yml`, `deploy.yml`, `auto-pr.yml`, `auto-issue-fix-bot.yml`).
- **Render Optimizations (`c3bdfb5`):** Added `setPaused()` + `visibilitychange` loop coordination via `syncRenderLoops()`, capped WebGL `pixelRatio`, and cached road asphalt gradients (`cachedRoadGrad`) per board size.

---

## Stage 5: Level Balancing, Isometric Assets & Tutorial Video Loops
- **Level Normalization:** Rebalanced Levels 3–4 and normalized vehicle sizes to 1 cell (`length: 1`).
- **In-Browser Level Editor (subsequently removed in Stage 6):** Built a grid editor with live solver checks and JSON export before streamlining the app.
- **Isometric Bike Assets & Exhaust Trails:** Created 12 3/4 isometric SVG bikes aligned across board/flight/dock, added exhaust puffs, and updated `findBlocker()` to 4-way BFS exit routing (`exitPath`).
- **Looping Video Tutorial (`src/ui/tutorial.ts`, `src/ui/tutorial-demos.ts`):** Added 4 animated 60fps tabs (**Basics**, **Rules**, **Boosters**, **Obstacles**) using real game sprites, plus **Replay Tutorial** in Settings.
- **Landmark Separation & Synced Notifications:** Split Level 4 (*Nha Trang* with *Tram Huong Tower*) and Level 6 (*Phu Quoc*), added `Hearts Remaining` on loss modals, and synced Notification toggles with browser `Notification.permission`.

---

## Stage 6: Supabase Backend, Automated Testing & Personal Project Alignment
- Built the hybrid Local-First + Supabase Cloud architecture (`src/services/backend-client.ts`, `src/services/monetization.ts`, `supabase/migrations/001..003`, Edge Functions `verify-win` & `verify-receipt` with CORS).
- Added the 2-second **`BIKE MATCH!`** fireworks celebration (`win-celebration.ts`), removed the prototype Level Editor, enforced sequential *Vietnam Journey* locks, and restricted Home carousel arrows to unlocked skins.
- Shipped **Google OAuth** identity linking (name/avatar sync + `identity_already_exists` recovery), `Customize Profile`, Realtime Leaderboard & Rider Teams (`003_seed_clans_and_realtime.sql`), fixed `Magnet` unlocking key-locked garages on Level 6, and fixed Bike Collection icons via inline `?raw` SVG gradient ID namespacing (`src/ui/icons.ts`).
- Added Vitest unit tests (`npm run test:unit`, `8/8 PASS`) and Playwright E2E (`npm run test:e2e`, `1/1 PASS`), integrated into `.github/workflows/ci.yml`.
- Reframed all repository documentation as an independent personal project, curated **25 essential AI skills** in `AI_SKILLS.md`, untracked `.agents/skills/`, and recorded always-on rules in `.agents/rules/workflow-and-git.md`.

---

## Stage 7: PBR Asset Pack, `9:16` Portrait Backdrops & Sculpted 3D Showroom
- Generated and packed the PBR board spritesheet (`public/assets/spritesheet/vehicles.png`, `1024×512` RGBA), six `640×640` showcase WebPs, obstacle PNGs, cleaned `splash-bg.jpg` decals, and finished all 6 painterly city maps (`src/assets/bg-*.webp`, with CC/Public Domain Wikimedia attributions recorded in `asset-manifest.json` and `README.md`).
- Produced six true **`9:16` portrait (`720×1280`)** backdrops (`src/assets/bg-*-portrait.webp`) keeping full Vietnamese landmarks unobstructed above perspective stone promenade / teakwood boardwalk foregrounds, while preserving the dark midnight-slate desktop outer `body` backdrop (`#090e1a → #131d36 → #070b14`).
- Rebuilt all 6 Home 3D bikes in Three.js r187 across modular files (`bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`) with sculpted `makeLoftedShell` fairings, `LatheGeometry` tires, cross-drilled rotors & calipers, `TubeGeometry` swept exhausts, coil-over shocks, `THREE.Timer`, `PCFShadowMap` `2048×2048`, `RoomEnvironment`, grounded transparent `ShadowMaterial` (no opaque turntable disc), inertia-damped 360° drag rotation, and excluded `#home-3d-canvas` from `attachTabSwipeGesture`.

---

## Latest Verified Checks
- `npm run build` (`tsc && vite build`): **PASS** (0 TypeScript errors, `1.55s`).
- `npm run solve`:
  - `level-1.json`: `SOLVABLE` (`minMoves=9, peakDock=3/7, randomWinRate=100.0%, states=67`)
  - `level-2.json`: `SOLVABLE` (`minMoves=15, peakDock=2/7, randomWinRate=49.2%, states=175`)
  - `level-3.json`: `SOLVABLE` (`minMoves=18, peakDock=5/7, randomWinRate=31.0%, states=132`)
  - `level-4.json`: `SOLVABLE` (`minMoves=18, peakDock=3/7, randomWinRate=11.2%, states=187`)
  - `level-5.json`: `SOLVABLE` (`minMoves=24, peakDock=4/7, randomWinRate=4.0%, states=221`)
  - `level-6.json`: `SOLVABLE` (`minMoves=27, peakDock=5/7, randomWinRate=0.2%, states=397`)
  - `level-7.json`: `SOLVABLE` (`minMoves=24, peakDock=4/7, randomWinRate=1.0%, states=407`)
  - `level-8.json`: `SOLVABLE` (`minMoves=27, peakDock=5/7, randomWinRate=0.0%, states=628`)
  - `level-9.json`: `SOLVABLE` (`minMoves=27, peakDock=4/7, randomWinRate=0.0%, states=548`)
  - `level-10.json`: `SOLVABLE` (`minMoves=27, peakDock=3/7, randomWinRate=0.0%, states=583`)
  - Undo immutability (1,000 random moves): **PASS**
  - Booster color-triplet invariant (300 states): **PASS**
- `npm run test:unit`: **14/14 PASS** · `npm run test:backend`: **12/12 PASS** · `npm run test:e2e`: **PASS**.
