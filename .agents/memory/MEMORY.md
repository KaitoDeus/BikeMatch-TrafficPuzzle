# Project Memory (`Bike Match – Traffic Puzzle`)

> Bộ nhớ ngữ cảnh dài hạn lưu kiến trúc, tiến độ và bài học kỹ thuật của dự án cá nhân.

## 1. Thông tin cốt lõi
- **Loại dự án:** Sản phẩm phát triển cá nhân độc lập (**Personal Project**).
- **Thể loại:** Traffic Unblock + 7-slot Match-3 Dock lấy bối cảnh địa danh Việt Nam.
- **Stack hiện tại:** Vite + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + Three.js r187 + HiDPI HTML5 Canvas 2D + Web Audio API + Supabase (Hybrid Local-First) + Vitest + Playwright + Node.js CLI Solver.
- **Live URLs:** https://bikematch-trafficpuzzle.vercel.app/ (Vercel) · https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/ (GitHub Pages).

## 2. Kiến trúc hiện tại
- **`src/core/` (Pure TypeScript, 0 DOM):**
  - `types.ts`: Mô hình `BikeEntity` (1–2 ô), `ObstacleCell`, `GarageSpawner` (hầm xe xuất tuần tự, `hasKey` / `lockedByKey`), `GameState`, `TapOutcome`.
  - `engine.ts`: `findBlocker` (BFS 4 hướng xuống hàng đáy), `canBikeExit`, `applyTap`, `stashDockToReserve`, `applyReserveTap`, `shuffleBoardColors`, `useMagnet` (mở khóa hầm nếu hút xe mang chìa khóa), `unlockExtraDockSlot`, `cloneState` bất biến cho Undo.
  - `solver.ts`: `validateLevelSchema`, `solveFromState` (Canonical Multiset Hash + Heuristic Best-First Search), `estimateRandomWinRate` (Monte Carlo 500 lượt).
- **`src/render/` & `src/audio/`:**
  - `spritesheet.ts`: Nạp PNG Spritesheet PBR ngoài (`public/assets/spritesheet/vehicles.png` `1024×512` RGBA + `atlas.json`) với fallback về SVG.
  - `game-view.ts` & `theme-backdrop.ts`: Canvas 2D 60fps HiDPI (`devicePixelRatio`), bóng tiếp xúc AO, khay Dock/Reserve kim loại, animation bay Bezier + khói ống xả + nổ `BIKE MATCH!` & pháo hoa.
  - `bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`: Sân khấu trưng bày 3D Three.js r187 (`THREE.Timer`, `PCFShadowMap` `2048×2048`, `RoomEnvironment`, `ShadowMaterial` trong suốt bám đúng cao độ lốp), 6 mẫu xe lofted bo cong, map PBR canvas và kéo xoay 360° có quán tính trên nền dọc `9:16` `src/assets/bg-*-portrait.webp` (`720×1280`).
  - `sfx.ts`: Web Audio API SFX & nhạc nền theo màn (`src/assets/audio/`).
- **`src/services/` & `supabase/`:**
  - `backend-client.ts`, `monetization.ts`, migrations `001..003` (RLS `(select auth.uid())`, FK indexes, Realtime clans/leaderboard), Edge Functions `verify-win` & `verify-receipt`.
- **`public/levels/`:**
  - `manifest.json` + `level-1.json` .. `level-6.json` (thêm màn mới chỉ cần thêm JSON và khai báo trong `manifest.json`).

## 3. Thông số kiểm chứng gần nhất (`npm run solve`)
1. `level-1.json`: `SOLVABLE` (`minMoves=9`, `peakDock=3/7`, `randomWinRate=100.0%`, `states=67`)
2. `level-2.json`: `SOLVABLE` (`minMoves=15`, `peakDock=5/7`, `randomWinRate=1.4%`, `states=307`)
3. `level-3.json`: `SOLVABLE` (`minMoves=18`, `peakDock=5/7`, `randomWinRate=0.4%`, `states=235`)
4. `level-4.json`: `SOLVABLE` (`minMoves=18`, `peakDock=5/7`, `randomWinRate=0.2%`, `states=212`)
5. `level-5.json`: `SOLVABLE` (`minMoves=24`, `peakDock=4/7`, `randomWinRate=4.0%`, `states=221`)
6. `level-6.json`: `SOLVABLE` (`minMoves=27`, `peakDock=4/7`, `randomWinRate=0.0%`, `states=633`)
- Kiểm thử bất biến Undo 1.000 bước & Booster 300 trạng thái: `PASS`.
- Automated suites: `npm run test:unit` (`8/8 PASS`), `npm run test:backend` (`11/11 PASS`), `npm run test:e2e` (`1/1 PASS`).

## 4. Trạng thái hiện tại
- [x] Core Engine + Solver + 4 Boosters (`Undo`, `Shuffle`, `Park 3`, `Magnet`) + 3 tim lỗi + đồng hồ 3 phút + ô dock thứ 8.
- [x] 6 màn chơi dữ liệu JSON (`Hà Nội`, `Đà Nẵng`, `Huế`, `Nha Trang`, `TP.HCM`, `Phú Quốc`), khóa tiến trình trong *Vietnam Journey*.
- [x] Nâng cấp asset PBR (`vehicles.png`, 6 showcase WebP `640×640`, obstacle PNGs), 6 nền dọc `9:16` (`720×1280` `bg-*-portrait.webp`) và sân khấu 3D Three.js r187 tương tác 360° không bệ đĩa che cảnh.
- [x] Nền ngoài desktop (`body`) giữ nguyên gradient tối xanh-đen (`#090e1a → #131d36 → #070b14`).
- [x] Hệ thống UI 9 màn, Tutorial Video Loop, màn hình chúc mừng `BIKE MATCH!` (2s), bộ **25 AI Skills** chọn lọc trong `.agents/skills/` (ẩn khỏi Git; link import nhanh tại `AI_SKILLS.md`).
- [x] Hybrid Supabase Backend (Anonymous Guest + Google OAuth, Realtime Leaderboard & Clans Hub), CI/CD GitHub Actions & Deploy Vercel / GitHub Pages.
- [ ] Giai đoạn kế tiếp: Đóng gói native Android/iOS qua Capacitor, gắn SDK AdMob / Play Billing / StoreKit thật, và sinh thêm bản vẽ tay riêng cho `Aero Glide 160` vàng & `hue`/`nhatrang`/`hcmc` khi cần.
