# Project Memory (`Bike Match – Traffic Puzzle`)

> Bộ nhớ ngữ cảnh dài hạn lưu kiến trúc, tiến độ và bài học kỹ thuật của dự án.

## 1. Thông tin cốt lõi
- **Đề bài:** [Builder.pdf](../../Builder.pdf) — Hạn nộp: 17:00 ngày 18/12/2026 (72h).
- **Game chọn:** Biến thể của **Car Match – Traffic Puzzle** (Traffic Unblock + 7-slot Match-3 Dock).
- **Stack hoàn thiện:** Vite + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + Three.js + HiDPI HTML5 Canvas 2D + Web Audio API + Node.js CLI Solver.

## 2. Kiến trúc hiện tại
- **`src/core/` (Pure TypeScript, 0 DOM):**
  - `types.ts`: Mô hình `BikeEntity` (1–2 ô), `ObstacleCell`, `GarageSpawner` (hầm xe xuất tuần tự), `GameState`, `TapOutcome`.
  - `engine.ts`: `findBlocker`, `canBikeExit`, `applyTap` (trả sự kiện bay, ghép 3, xuất hầm, kiểm tra thắng & thua `dock_full` / `deadlock`), `cloneState` bất biến cho Undo.
  - `solver.ts`: `validateLevelSchema`, `solveFromState` (Canonical Multiset Hash + Heuristic Best-First Search, dùng chung cho cả CLI và nút **💡 Gợi ý** trong game), `estimateRandomWinRate` (Monte Carlo 500 lượt).
- **`src/render/` & `src/audio/`:**
  - `spritesheet.ts`: Nạp PNG Spritesheet ngoài (`public/assets/spritesheet/atlas.json`) với fallback từng khóa về bộ vector SVG nội bộ (`bike-1-*`, `bike-2-*`, `barrier`, `garage`), vẽ theo kích thước local chuẩn không bị méo khi xoay 90°.
  - `game-view.ts`: Vòng lặp 60fps HiDPI (`devicePixelRatio`), hiệu ứng xe rời làn + bụi khói + đường cong Bezier vào khay 7 ô, giữ nhịp nổ `GHÉP 3!` đúng lúc xe thứ 3 hạ cánh, rung lắc & nháy đỏ ô chắn khi chạm xe bị kẹt, khung vàng cho Smart Hint.
  - `sfx.ts`: Âm thanh tương tác tổng hợp bằng Web Audio API (có lưu trạng thái bật/tắt).
- **`public/levels/`:**
  - `manifest.json` + `level-1.json` .. `level-5.json` (thêm màn 6 chỉ cần thêm file JSON và khai báo trong `manifest.json`).

## 3. Thông số kiểm chứng 6 màn chơi (`npm run solve`)
1. `level-1.json`: `SOLVABLE` (`minMoves=9`, `peakDock=3/7`, `randomWinRate=100.0%`, `states=67`)
2. `level-2.json`: `SOLVABLE` (`minMoves=15`, `peakDock=3/7`, `randomWinRate=9.0%`, `states=258`)
3. `level-3.json`: `SOLVABLE` (`minMoves=18`, `peakDock=3/7`, `randomWinRate=14.4%`, `states=254`)
4. `level-4.json`: `SOLVABLE` (`minMoves=21`, `peakDock=2/7`, `randomWinRate=9.0%`, `states=760`)
5. `level-5.json`: `SOLVABLE` (`minMoves=24`, `peakDock=3/7`, `randomWinRate=4.6%`, `states=458`)
6. `level-6.json`: `SOLVABLE` (`minMoves=27`, `peakDock=3/7`, `randomWinRate=2.6%`, `states=837`)
- Kiểm thử bất biến Undo 1.000 bước & Booster 300 trạng thái: `PASS`.

## 4. Trạng thái hoàn thiện MVP
- [x] Core Engine + Solver + In-game Smart Hint + Undo + Shuffle + Magnet + Restart.
- [x] Khung viewport kéo dãn toàn chiều cao (`100dvh`) với cột nền đá viền hai bên màn hình rộng (kiểu *Cards of the Undead*), Canvas tự co giãn theo `ResizeObserver`, và tích hợp toàn bộ **9 màn chơi tương tác thật** vào `index.html` (`Splash`, `Home`, `Gameplay`, `Settings`, `Shop`, `Leaderboard`, `Teams`, `Collection`, `Streak Race`).
- [x] 5 màn chơi độ khó tăng dần đơn điệu, xác thực 100% bằng Solver (+ 1.000 bước Undo & 300 trạng thái Booster).
- [x] Canvas 2D 60fps Renderer + Animation mượt + Web Audio SFX + Responsive Mobile/Desktop UI.
- [x] Nâng cấp Background Cartoon hoạt hình vui nhộn (`cartoon-city-scene.svg`, `scooter-mascot.svg`, công viên & vạch qua đường quanh bàn chơi) và màn hình Loading hoàng hôn tốc độ (`splash-bg.jpg` + logo SVG `BIKE MATCH` có cánh tốc độ).
- [x] Design System (`design-system.html`) & 9 Screen Prototypes (`prototypes.html`).
- [x] Hoàn thiện `README.md` (trả lời 4 câu) và `AI_LOG.md`.
- [x] Cài đặt trọn bộ **85 AI Skills** trong `.agents/skills/` (`82 skills + router` từ `awesome-gamedev-agent-skills` + `pixijs` & `pixijs-sound` từ `pixijs-skills`), đồng bộ `AGENTS.md` và `CLAUDE.md`.
- [x] Hoàn thiện màn Loading real-time tự vào Home (`splash-bg.jpg`), màn Home 3D Three.js PBR Scooter tương tác (`src/render/home-bike-3d.ts` trên nền `home-hero-3d.jpg`), toàn bộ UI tiếng Anh với font `Fredoka` đồng nhất và bộ 29 SVG Icons (`src/ui/icons.ts`).
- [x] Đã xóa `design-system.html` / `prototypes.html` và đại tu đồng bộ giao diện toàn bộ màn hình (`Shop`, `Leaderboard`, `Teams`, `Garage`, `Streak`, `Gameplay`, `Modals`) với nền riêng toàn chiều cao, thẻ 3D vát cạnh và bục podium Gold/Silver/Bronze.
- [x] Đã cài đặt `three` (`^0.187.0`), `pixi.js` (`^8.23.0`), `gsap` (`^3.15.1`) + `@types/three` và tạo sẵn starter adapters (`src/render/three-stage.ts`, `src/render/pixi-stage.ts`).
- [ ] Deploy static `dist/` lên GitHub Pages / itch.io và điền URL vào `README.md`.
