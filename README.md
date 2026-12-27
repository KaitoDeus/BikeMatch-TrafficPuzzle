# Bike Match – Traffic Puzzle

> Dự án phát triển cá nhân độc lập (**Personal Project**) — Game puzzle giải tỏa kẹt xe kết hợp ghép 3 (Traffic Unblock + 7-slot Match-3 Dock) lấy bối cảnh các địa danh Việt Nam, dữ liệu màn JSON tách rời khỏi code, sân khấu trưng bày xe 3D **Three.js** tương tác 360°, backend **Supabase** hybrid và công cụ kiểm chứng màn tự động (`npm run solve`).

- **Bản chơi được (Vercel — Chính):** https://bikematch-trafficpuzzle.vercel.app/
- **Bản chơi được (GitHub Pages — Dự phòng):** https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/
- **Mã nguồn (GitHub):** https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle
- **Tài liệu:** [ROADMAP.md](./ROADMAP.md) · [HISTORY.md](./HISTORY.md) · [AI_LOG.md](./AI_LOG.md) · [AI_SKILLS.md](./AI_SKILLS.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [Giấy phép (MIT)](./LICENSE)

---

## Tổng quan sản phẩm

**Bike Match – Traffic Puzzle** kết hợp hai cơ chế kinh điển: **thoát xe tìm đường 4 hướng (Traffic Unblock)** và **khay ghép 3 giới hạn 7 ô (Tile Match Dock)**. Toàn bộ luật chơi được viết bằng TypeScript thuần trong `src/core/` (không phụ thuộc DOM, Canvas hay Three.js) để dùng chung cho trình duyệt, bộ kiểm thử đơn vị và công cụ Solver CLI.

---

## Tính năng chính

### Gameplay & Progression
- **Core gameplay đúng luật & bất biến toán học (`% 3 === 0`):** Thắng/thua đầy đủ (`dock_full`, `timeout` 3 phút, `out_of_hearts` 3 tim phạm lỗi), tìm đường thoát 4 hướng (BFS) vòng qua chướng ngại vật, rào chắn cố định (`obstacles`), hầm xe xuất tuần tự (`garages`) và cơ chế **Chìa khóa mở khóa hầm (`hasKey` / `lockedByKey`)**.
- **Mở rộng ô Dock thứ 8:** Mua lại nhiều lần bằng Coin khi đầy khay 7 ô (tự thu gọn về 7 ô sau 1 lượt chọn xe).
- **4 Booster hoạt động thật:** *Hoàn tác (`Undo`)*, *Đảo màu (`Shuffle`)*, *Gửi tạm 3 xe (`Park 3`)*, *Hút bộ 3 (`Magnet` — tự mở khóa hầm nếu hút xe mang chìa khóa, khóa Undo để bảo toàn tính công bằng)*.
- **Dữ liệu màn tách rời 100% khỏi code:** 6 màn (`level-1.json` .. `level-6.json`) khai báo trong `public/levels/manifest.json`; thêm màn mới chỉ cần thêm JSON và đăng ký trong `manifest.json`. *Vietnam Journey* tự khóa và mở màn tuần tự theo tiến độ.

### Đồ họa, 3D Showroom & Âm thanh
- **Sân khấu xe 3D Three.js r187 tương tác 360° (`#home-3d-canvas`):** 6 mẫu xe hư cấu (*Metro Cub 99, Aero Glide 160, Veloce 155, Apex ZX-10, Torino Cafe, Bella Cargo*) dựng bằng mặt cắt bo cong 3D (`makeLoftedShell`), lốp `LatheGeometry`, vành nan hoa / Y-spoke, đĩa phanh đục lỗ, ống xả `TubeGeometry`, phuộc lò xo xoắn, map PBR sinh bằng canvas (`bike-textures-3d.ts`), `RoomEnvironment`, `PCFShadowMap` `2048×2048`, bóng tiếp xúc trong suốt (không bệ đĩa che cảnh) và thao tác kéo xoay 360° có quán tính.
- **6 nền địa danh Việt Nam chuẩn dọc portrait `9:16` (`720×1280`):** Hà Nội (Hồ Gươm), Đà Nẵng (Cầu Rồng), Huế (Ngọ Môn), Nha Trang (Hòn Nội), TP.HCM (Landmark 81 & Cầu Ba Son), Phú Quốc (bãi biển & cầu gỗ) nối liền mặt sân đá granite / sàn gỗ teakwood theo phối cảnh.
- **Board Canvas 2D HiDPI 60fps & Asset PBR:** Spritesheet RGBA `1024×512` (`vehicles.png`), bóng tiếp xúc AO, khay Dock/Reserve kim loại, hiệu ứng pháo hoa **`BIKE MATCH!` (2s)**, Tutorial dạng video loop (`Basics` / `Rules` / `Boosters` / `Obstacles`), nhạc nền & SFX Web Audio API.

### Backend, Social & CI/CD
- **Kiến trúc Hybrid Local-First + Supabase PostgreSQL:** Migrations `001..003` (FK indexes, `(select auth.uid())` RLS, Realtime & RPC bảng xếp hạng), tự động cấp JWT Anonymous Guest + liên kết **Google OAuth** (đồng bộ tên, avatar & khôi phục save khi `identity_already_exists`), hộp thoại `Customize Profile`, Edge Functions (`verify-win`, `verify-receipt` kèm CORS).
- **Social & Economy:** Shop, Bảng xếp hạng Realtime, Rider Teams dữ liệu thật (Tạo Clan, Xin/Tặng Tim, Weekend Clan Chest, Safe Quick-Chat), Streak Race, Cài đặt âm lượng & thông báo đồng bộ trình duyệt, hỗ trợ Remote CDN levels (`VITE_REMOTE_LEVELS_URL`), adapter Rewarded Ads / IAP và cấu hình `capacitor.config.json`.
- **Tự động hóa:** Bộ test Vitest (`src/core/`), Node Test (`tests/backend/`), Playwright E2E (`tests/e2e/`) và GitHub Actions CI/CD (`.github/workflows/ci.yml`, `deploy.yml`, `supabase-deploy.yml`).

---

## Hệ thống 6 màn chơi (`npm run solve`)

| Màn | Địa danh & Yếu tố chính | Lưới | `minMoves` | Đỉnh khay | Tỷ lệ thắng ngẫu nhiên | Số trạng thái Solver |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Màn 1** | Hà Nội (Hồ Gươm) — Thoát xe & Ghép 3 (3 màu an toàn) | `4×4` | 9 | `3/7` | **100.0%** | 67 |
| **Màn 2** | Đà Nẵng (Cầu Rồng) — Quản lý khay 7 ô & kẹt tâm | `5×5` | 15 | `5/7` | **1.4%** | 307 |
| **Màn 3** | Huế (Ngọ Môn) — Rào chắn cố định | `5×5` | 18 | `5/7` | **0.4%** | 235 |
| **Màn 4** | Nha Trang — Mở rộng làn & rẽ hướng | `5×5` | 18 | `5/7` | **0.2%** | 212 |
| **Màn 5** | TP.HCM — Hầm xe tuần tự + Chìa khóa | `5×6` | 24 | `4/7` | **4.0%** | 221 |
| **Màn 6** | Phú Quốc (JSON-only) — Phối hợp đa hầm | `6×5` | 27 | `4/7` | **0.0%** | 633 |

> Màn 1 dùng 3 màu nên theo nguyên lý Dirichlet khay tối đa chứa `3 × 2 = 6 < 7` xe — giúp người mới nắm luật tự nhiên. Tất cả 6 màn đều vượt qua kiểm tra `SOLVABLE`, bất biến Undo (1.000 bước ngẫu nhiên) và bất biến Booster màu bộ 3 (300 trạng thái).

---

## Kiến trúc thư mục

- `src/core/` — Logic game thuần TypeScript (`types.ts`, `engine.ts`, `solver.ts`), 0 phụ thuộc DOM/Canvas.
- `src/state/` — Hồ sơ người chơi (`PlayerProfile`), kinh tế booster, tim hồi 30 phút, bộ sưu tập xe.
- `src/io/` — Tải dữ liệu màn JSON (`levels.ts` + remote CDN fallback) và thông báo (`notifications.ts`).
- `src/audio/` — Web Audio SFX & nhạc nền theo màn (`sfx.ts`).
- `src/render/` — Canvas 2D (`game-view.ts`, `theme-backdrop.ts`, `spritesheet.ts`) và Three.js 3D (`bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`).
- `src/services/` — Hybrid Supabase client (`backend-client.ts`) và monetization adapter (`monetization.ts`).
- `src/ui/` — Icons, design tokens, điều hướng vuốt tab và controller từng màn (`ui/screens/*.ts`).
- `src/solver/` — CLI Solver (`solve.ts`).
- `public/levels/` — Nguồn dữ liệu màn JSON duy nhất (`manifest.json`, `level-*.json`).

---

## Cách chạy & Kiểm tra dự án

```bash
npm install          # Cài đặt thư viện
npm run dev          # Chạy bản dev tại http://localhost:5173
npm run build        # Kiểm tra TypeScript (tsc) & đóng gói production vào dist/
npm run solve        # Chạy Solver kiểm tra toàn bộ màn + bất biến Undo & Booster
npm run test:unit    # Chạy bộ kiểm thử đơn vị Vitest cho core logic (8/8 PASS)
npm run test:backend # Chạy bộ kiểm thử tự động Backend, IAP & Supabase Schema (11/11 PASS)
npm run test:e2e     # Chạy Playwright E2E trên Chromium cho luồng chơi chính
```

---

## Hướng phát triển tiếp theo

Xem chi tiết lộ trình dài hạn (màn chơi 7–25+, đóng gói Android/iOS qua Capacitor, SDK AdMob & Google Play / App Store Billing thật) tại [ROADMAP.md](./ROADMAP.md).

---

## Nguồn Asset
- **Mô hình 3D & Đồ họa Canvas 2D:** Tự dựng bằng Three.js (`src/render/bike-geometry-3d.ts`, `bike-models-3d.ts`, `bike-textures-3d.ts`), Canvas 2D (`src/render/game-view.ts`, `src/render/theme-backdrop.ts`), spritesheet PBR (`public/assets/spritesheet/vehicles.png` + `asset-manifest.json`), và SVG nội bộ (`public/assets/`).
- **Nền địa danh Việt Nam (`src/assets/bg-*.webp` và bản dọc `bg-*-portrait.webp` `720×1280`):**
  - *Hà Nội, Đà Nẵng, Phú Quốc:* Minh họa hội họa ánh sáng sớm (`image-generator`), mở rộng khung dọc 9:16 + mặt sân phối cảnh.
  - *Huế (Ngọ Môn):* Esmée Winnubst (`CC BY 2.0`, Wikimedia Commons `File:4.4 Hue-4 (35792380034).jpg`), xử lý màu hội họa buổi sáng & mở rộng khung dọc 9:16.
  - *Nha Trang (Hòn Nội):* Minh Duc Ly (`Public domain`, Wikimedia Commons `File:Hòn Nội, Nha Trang Bay, Vietnam.jpg`), xử lý màu ánh sáng sớm & mở rộng khung dọc 9:16.
  - *TP.HCM (Sông Sài Gòn & Cầu Ba Son):* Alexkom000 (`CC BY 4.0`, Wikimedia Commons `File:2024-11-16 Ho Chi Minh City 4.jpg`), cắt viền, xử lý bầu trời nắng sớm & mở rộng khung dọc 9:16.
- **Ảnh nền Loading (`src/assets/splash-bg.jpg`):** Ảnh minh họa riêng cho dự án (đã xóa toàn bộ chữ/logo trên thân xe).
- **Âm thanh:** SFX tổng hợp qua Web Audio API (`src/audio/sfx.ts`) và nhạc nền lưu trong `src/assets/audio/` (`home.mp3`, `gameplay.mp3`).
