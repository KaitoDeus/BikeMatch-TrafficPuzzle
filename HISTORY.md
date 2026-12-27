# Lịch sử Phát triển (HISTORY)

> Ghi nhận các cột mốc kỹ thuật, quyết định thiết kế và tiến trình hoàn thiện dự án **Bike Match – Traffic Puzzle** theo từng giai đoạn.

---

## Giai đoạn 1: Khởi tạo Core Engine, Dữ liệu Màn & Solver (`9adee22` – `first commit`)
- **Kiến trúc tách lớp:** Tách toàn bộ luật chơi thuần TypeScript vào `src/core/` (`types.ts`, `engine.ts`, `solver.ts`) không phụ thuộc DOM, Canvas hay `localStorage` để dùng chung cho cả trình duyệt và Node.js CLI (`src/solver/solve.ts`).
- **Hệ thống màn chơi tách rời dữ liệu:** Tổ chức 6 màn (`public/levels/level-1.json` .. `level-6.json`) khai báo qua `public/levels/manifest.json`, đảm bảo thêm màn mới không cần sửa code.
- **Công cụ kiểm màn (`npm run solve`):** Chuyển từ BFS thuần sang **Canonical Multiset Hash + Heuristic Best-First Search** giúp giải màn 24 xe trong vài mili-giây, đồng thời tích hợp kiểm thử bất biến Undo (1.000 bước) và Booster (300 trạng thái).
- **Hệ thống AI Skills & Rules:** Tích hợp 85 AI skills vào `.agents/skills/` và bộ quy tắc kiến trúc tại `AGENTS.md` và `.agents/rules/architecture-and-modularity.md` (giữ `src/main.ts` mỏng, module hóa rõ ràng).

---

## Giai đoạn 2: Nâng cấp Gameplay, Audio & Giao diện Mobile (`b401ec6` → `995c5dd`)
- **Responsive & HUD (`b401ec6`):** Sửa lỗi rớt dòng ở thanh hiển thị màn chơi trên di động và tối ưu hiển thị `.toast`.
- **Cơ chế Tim & Hồi phục 30 phút (`837dcf4`, `51f2206`):** Nhúng số tim màu trắng trực tiếp vào trong icon trái tim, hiển thị đếm ngược hồi tim mỗi **30 phút** (`HEART_REGEN_MS = 30 * 60 * 1000`).
- **Quy tắc ô Dock thứ 8 (`995c5dd`):** Sửa logic hồi sinh bằng ô dock thứ 8 (`extraSlotActive` + `consumeTemporaryExtraSlot`) để ô mở rộng chỉ tồn tại cho **1 lần chọn xe duy nhất** rồi tự động thu gọn về 7 ô.
- **Hệ thống Booster & Economy:** Hoàn thiện 4 booster hoạt động thật (`Undo`, `Shuffle`, `Park 3`, `Magnet` khóa Undo sau khi dùng), đồng bộ giá trong Shop và gói Starter Bundle mua 1 lần.
- **Âm thanh & Địa danh Việt Nam:** Tích hợp nhạc nền (`src/assets/audio/`) và hệ thống chọn địa danh (*Hà Nội – Hồ Gươm, Đà Nẵng, Huế, Nha Trang, TP.HCM*) kèm backdrop riêng cho từng màn.

---

## Giai đoạn 3: Nâng cấp 3D Garage, Splash Screen & Màn hình Profile (`c8692c9` → `07838ac`)
- **Dựng 6 mẫu xe 3D Three.js thực tế (`c8692c9`, `2e5e9c0`):**
  - Tinh chỉnh góc nghiêng phuộc trước, vè chắn bùn, thân vỏ PBR metallic lacquer (`MeshPhysicalMaterial` + `RoomEnvironment`), và loại bỏ mắt hoạt hình 3D để xe trông thực tế hơn.
  - Chuẩn hóa tên gọi 6 mẫu xe hư cấu (`Metro Cub 99`, `Veloce 155`, `Apex ZX-10`, `Aero Glide 160`, `Bella Cargo`, `Torino Cafe`).
- **Cập nhật Splash Screen (`8ca764e`):** Thay `splash-bg.jpg` bằng poster 3 mẫu xe khác nhau trên phố hoàng hôn (không mắt hoạt hình).
- **Thanh Topbar Home & Màn hình Profile (`e9a0f3a` → `07838ac`):**
  - Làm trong suốt `.top-hud`, căn giữa Coin & Heart, bổ sung nút Avatar khách màu trắng bên trái.
  - Xây dựng màn hình **Profile** toàn màn hình (`src/ui/screens/profile-modal.ts`) với thẻ định danh xanh dương (tên có thể chỉnh sửa, cấp độ, team, xe đang trang bị) và bảng **General Stats** gồm 6 thẻ vuông (`First Try Wins`, `Total Wins`, `Best Streak`, `Levels Cleared`, `Garage Bikes`, `Total Score`).
  - Loại bỏ bounce easing trên `tabIconPop` (`23ca309`) và khắc phục toàn bộ cảnh báo giao diện/tương phản từ Impeccable (`770e108`).

---

## Giai đoạn 4: Tự động hóa CI/CD & Tối ưu Hiệu năng (`c3bdfb5`)
- **Tài liệu & Quy chuẩn mã nguồn mở:** Bổ sung `.gitignore` (loại trừ `*.pdf` và `NOTES.md`), `LICENSE` (MIT), `CONTRIBUTING.md`, `README.md` và các GitHub Actions workflows (`.github/workflows/ci.yml`, `deploy.yml`, `auto-pr.yml`, `auto-issue-fix-bot.yml`).
- **Tối ưu Hiệu năng Render (`c3bdfb5`):**
  - Thêm `setPaused()` và lắng nghe `visibilitychange` qua `syncRenderLoops()` để tạm dừng vòng lặp `requestAnimationFrame` của cả Three.js (`HomeBike3DStage`) lẫn Canvas 2D (`GameCanvasView`) khi màn hình hoặc tab không hiển thị.
  - Giới hạn `pixelRatio` WebGL tối đa `2` và `shadow.mapSize` ở `1024×1024` để giảm tải GPU trên màn hình mật độ điểm ảnh cao.
  - Cache gradient mặt đường (`cachedRoadGrad`) theo kích thước bàn chơi trong `GameCanvasView` để tránh cấp phát lại mỗi khung hình.

---

## Giai đoạn 5: Hoàn thành Roadmap v1.1 – Level Editor, Isometric & Tutorial Video Loop
- **Cân bằng & Chuẩn hóa màn chơi (`level-3.json`..`level-6.json`):** Tinh chỉnh phân bổ màu Màn 3–4 và đồng nhất toàn bộ xe về kích thước 1 ô (`length: 1`).
- **In-browser Level Editor (`src/ui/screens/level-editor.ts`, `src/styles/level-editor.css`):** Tạo lưới `4×4..6×6`, đặt xe, Barrier, Garage, kiểm tra schema + giải thử bằng Solver trực tiếp trên trình duyệt, chơi thử ngay (`Playtest Now`) và xuất JSON.
- **Bộ Asset Xe Máy Isometric & Vệt khói (`public/assets/bikes/`, `src/render/game-view.ts`):** Thiết kế lại toàn bộ 12 SVG xe máy 3/4 Isometric, đồng bộ hướng xe trên bàn chơi/bay/dock, nhả vệt khói ống xả liên tục và xóa chấm vàng chỉ hướng.
- **Tìm đường thoát 4 hướng BFS (`src/core/engine.ts`) & Ô thứ 8 mua lại nhiều lần (`result-modal.ts`):** Nâng cấp `findBlocker()` sang BFS 4 hướng vòng qua chướng ngại vật xuống hàng đáy, và cho phép mua lại ô dock thứ 8 nhiều lần khi còn đủ Coin.
- **Nâng cấp 3D Garage PBR (`bike-models-3d.ts`, `home-bike-3d.ts`):** Giảm độ phình bevel, tăng độ bóng sơn clearcoat, lộ mâm nan hoa chrome và gắn khít kính chắn gió xe xanh lá.
- **Tutorial Popup Video Loop (`src/ui/tutorial.ts`, `src/ui/tutorial-demos.ts`):** Popup **How to Play** tự động mở với 4 tab minh họa 60fps (**Basics**, **Rules** với 4 tình huống Thắng/Thua ít text, **Boosters**, **Obstacles**) dùng chung bộ sprite thật của game và hỗ trợ **Replay Tutorial** trong Settings.
- **Tinh chỉnh Asset & Địa danh (`public/assets/bikes/`, `src/assets/`):** Căn thẳng góc bánh xe Isometric (`10°–12°`), thay toàn bộ cây xanh tròn phẳng bằng cây 3 tầng có thân cành, tách riêng nền **Level 4 Nha Trang** (thêm dãy khách sạn + **Tháp Trầm Hương**) và **Level 6 Phú Quốc** (`home-bg-phuquoc.svg`), sửa vầng sáng mặt trời không bị cắt cạnh, phóng to Chìa khóa & Ổ khóa Garage, đồng bộ nút Notifications với `Notification.permission` trình duyệt và hiển thị `Hearts Remaining` khi thua.

---

## Trạng thái Kiểm chứng Gần nhất
- `npm run build` (`tsc && vite build`): **PASS** (0 lỗi TypeScript).
- `npm run solve`:
  - `level-1.json`: `SOLVABLE` (`minMoves=9, peakDock=3/7, randomWinRate=100.0%, states=67`)
  - `level-2.json`: `SOLVABLE` (`minMoves=15, peakDock=5/7, randomWinRate=1.4%, states=307`)
  - `level-3.json`: `SOLVABLE` (`minMoves=18, peakDock=5/7, randomWinRate=0.4%, states=235`)
  - `level-4.json`: `SOLVABLE` (`minMoves=18, peakDock=5/7, randomWinRate=0.2%, states=212`)
  - `level-5.json`: `SOLVABLE` (`minMoves=24, peakDock=4/7, randomWinRate=4.0%, states=221`)
  - `level-6.json`: `SOLVABLE` (`minMoves=27, peakDock=4/7, randomWinRate=0.0%, states=633`)
  - Kiểm thử bất biến Undo (1.000 bước ngẫu nhiên): **PASS**
  - Kiểm thử bất biến Booster màu bộ 3 (300 trạng thái): **PASS**
- `npm run test:unit`: **8/8 PASS** · `npm run test:backend`: **11/11 PASS** · `npm run test:e2e`: **1/1 PASS**.

## Giai đoạn 6: Nâng cấp Backend Supabase, Kiểm thử Tự động & Playtest
- Hoàn thiện kiến trúc Hybrid Local-First + Supabase Cloud (`src/services/backend-client.ts`, `src/services/monetization.ts`, `supabase/migrations/001..002`, `supabase/functions/verify-win` & `verify-receipt`).
- Bổ sung bộ kiểm thử tự động `npm run test:backend` (`8/8` tests PASS) và workflow CI/CD `.github/workflows/supabase-deploy.yml` + `.env.example`.
- Thực hiện Playtest trình duyệt thực tế tại `http://127.0.0.1:4173/`: xác nhận Anonymous JWT Auth & upsert `player_profiles`/`player_saves` hoạt động thật, phát hiện và sửa lỗi CORS header trên Edge Functions + thêm trạng thái `Syncing…` ở Profile.
- Bổ sung màn hình chúc mừng `BIKE MATCH!` (2 giây) kèm pháo hoa (`src/ui/screens/win-celebration.ts`, `src/styles/win-celebration.css`), xóa hoàn toàn Level Editor, khóa màn chưa mở trong *Vietnam Journey*, ẩn/khóa mũi tên duyệt skin chưa mở ở màn Home và xóa toast cảnh báo Dock dư thừa.
- Hoàn thiện Auth, Profile & Realtime Social: tích hợp Google OAuth (đồng bộ tên, avatar, tự khôi phục save khi `identity_already_exists`), hộp thoại `Customize Profile` (Change Avatar / Edit Name), đồng bộ Leaderboard & Rider Teams Realtime với database Supabase (`003_seed_clans_and_realtime.sql`), sửa lỗi `Magnet` mở khóa Key Garage ở Màn 6, xóa mũi tên nút `Next Level`, và kiểm chứng toàn diện (`build`, `solve`, `11/11 test:backend`, playtest trình duyệt).
- Sửa lỗi hiển thị trống 6 thẻ xe trong Bike Collection bằng cách inline SVG (`?raw`) kèm namespace gradient ID theo từng màu (`src/ui/icons.ts`), và chuyển toàn bộ tài liệu sang định vị sản phẩm cá nhân độc lập.
- Bổ sung bộ kiểm thử tự động Vitest (`npm run test:unit` — 8/8 PASS cho `engine.ts` & `solver.ts`) và Playwright E2E (`npm run test:e2e` — PASS toàn bộ luồng Splash → Home → Journey → Profile → Garage → Thắng Level 1 → `BIKE MATCH!` 2s → Coin Modal), tích hợp vào `.github/workflows/ci.yml`.

## Giai đoạn 7: Asset Pack PBR, Nền dọc 9:16 & Sân khấu 3D Three.js r187 tương tác 360°
- Đóng gói spritesheet PBR `public/assets/spritesheet/vehicles.png` (`1024×512` RGBA), 6 showcase WebP `640×640`, ảnh vật cản PNG, làm sạch chữ/logo trên `splash-bg.jpg` và hoàn thiện bộ 6 nền địa danh `bg-*.webp`.
- Sinh 6 nền dọc `720×1280` (`src/assets/bg-*-portrait.webp`) giữ trọn danh thắng Việt Nam kèm mặt sân đá granite / sàn gỗ teakwood theo phối cảnh, giữ nền ngoài desktop tối giản (`#090e1a → #131d36 → #070b14`).
- Dựng lại toàn bộ 6 mô hình xe 3D bằng mặt cắt bo cong (`bike-geometry-3d.ts`, `bike-models-3d.ts`), map PBR sinh bằng canvas (`bike-textures-3d.ts`), `HomeBike3DStage` Three.js r187 (`THREE.Timer`, `PCFShadowMap` `2048×2048`, `RoomEnvironment`, `ShadowMaterial` trong suốt bám lốp, kéo xoay 360° có quán tính) và loại trừ `#home-3d-canvas` khỏi `attachTabSwipeGesture`.
