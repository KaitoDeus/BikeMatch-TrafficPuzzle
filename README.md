# Bike Match – Traffic Puzzle

> Bài tập **Builder (72h)** – Dựng lại cơ chế chính của **Car Match – Traffic Puzzle** (biến thể **Bike Match**), với 5+ màn chơi độ khó tăng dần theo các địa danh Việt Nam, dữ liệu màn JSON tách rời khỏi code, garage xe 3D Three.js và công cụ kiểm chứng màn tự động (`npm run solve`).

- **Bản chơi được (Vercel — Chính):** https://bikematch-trafficpuzzle.vercel.app/
- **Bản chơi được (GitHub Pages — Dự phòng):** https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/
- **Mã nguồn (GitHub):** https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle
- **Nhật ký dùng AI:** [AI_LOG.md](./AI_LOG.md) · **Lịch sử:** [HISTORY.md](./HISTORY.md) · **Lộ trình:** [ROADMAP.md](./ROADMAP.md) · **Đóng góp:** [CONTRIBUTING.md](./CONTRIBUTING.md) · **Giấy phép:** [LICENSE](./LICENSE)

---

## Trả lời 4 câu hỏi (README một trang)

### 1. Bạn chọn game nào, và vì sao?
Chọn **Car Match – Traffic Puzzle** (biến thể **Bike Match**). Cơ chế kết hợp giữa **giải tỏa kẹt xe theo hướng mũi tên (Traffic Unblock)** và **khay ghép 3 giới hạn 7 ô (Tile Match Dock)** có luật nhân quả tường minh, không phụ thuộc may rủi. Nhờ đó có thể tách toàn bộ luật chơi thành module TypeScript thuần (`src/core/`) dùng chung cho cả trình duyệt (Canvas 2D) lẫn công cụ Solver CLI (`npm run solve`) để đo kiểm độ khó định lượng trong 72 giờ.

### 2. Bạn làm được gì, chưa làm được gì?
- **Đã làm được:**
  - **Core gameplay đúng luật & bất biến toán học (`% 3 === 0`):** Có thắng, có thua (đầy khay 7 ô, hết giờ 3 phút, hết 3 tim), nút chơi lại, mở rộng ô thứ 8 bằng Coin (mua lại nhiều lần khi còn đủ Coin), tìm đường thoát 4 hướng (BFS) vòng qua chướng ngại vật, rào chắn cố định và hầm xe xuất tuần tự (`garages`).
  - **4 Booster hoạt động thật:** *Hoàn tác (`Undo`)*, *Đảo màu (`Shuffle`)*, *Gửi tạm 3 xe (`Park 3`)*, *Hút bộ 3 (`Magnet` — khóa Undo sau khi dùng để đảm bảo công bằng)*.
  - **Dữ liệu màn tách 100% khỏi code & Mở khóa tiến trình:** 6 màn (`level-1.json` .. `level-6.json`) khai báo trong `public/levels/manifest.json`; các màn chưa vượt qua trong *Vietnam Journey* tự động khóa và mở tuần tự theo tiến độ.
  - **Công cụ kiểm màn (`npm run solve`):** Tự động kiểm tra toàn bộ màn có giải được (`SOLVABLE`), đo số bước tối thiểu (`minMoves`), đỉnh khay (`peakDock`), tỷ lệ thắng ngẫu nhiên (`randomWinRate`), cùng 1.000 bước kiểm tra bất biến Undo và 300 trạng thái Booster.
  - **Giao diện, Isometric & 3D Garage:** Bộ xe Isometric đồng bộ hướng + vệt khói ống xả, nền nhựa đường procedural + ô trống đa dạng, 6 nền địa danh Việt Nam riêng biệt (Hà Nội, Đà Nẵng, Huế, Nha Trang – Tháp Trầm Hương, TP.HCM, Phú Quốc), màn hình chúc mừng **`BIKE MATCH!` (2s)** kèm pháo hoa 60fps trước khi nhận Coin, Garage 3D Three.js gồm 6 mẫu xe sơn bóng PBR (mũi tên chỉ duyệt skin đã mở), Popup Tutorial dạng video loop (`Basics` / `Rules` / `Boosters` / `Obstacles`), hệ thống Profile, Shop, Bảng xếp hạng, Đội nhóm (tìm kiếm + khóa Level 6), Streak Race, Cài đặt âm lượng & thông báo đồng bộ trình duyệt, cùng CI/CD + Auto-PR Bot trên GitHub Actions.
  - **Backend Supabase, Cloud Save, Clans Hub & Kiểm thử Backend:** Kiến trúc Hybrid Local-First + Supabase PostgreSQL (`001_initial_schema.sql`, `002_postgres_best_practices.sql`, `003_seed_clans_and_realtime.sql` tối ưu FK indexes, `(select auth.uid())` RLS & Realtime), tự động cấp JWT Anonymous Guest + liên kết **Google OAuth** (đồng bộ tên, avatar thật & khôi phục save khi `identity_already_exists`), hộp thoại `Customize Profile` (Change Avatar / Edit Name), Edge Functions (`verify-win`, `verify-receipt` kèm CORS), Leaderboard Realtime player thật & Rider Teams dữ liệu thật (Tạo Clan, Xin/Tặng Tim, Weekend Clan Chest, Safe Quick-Chat), tải màn từ Remote CDN (`VITE_REMOTE_LEVELS_URL`), Rewarded Ads / IAP, cấu hình `capacitor.config.json`, cùng bộ test tự động `npm run test:backend` (**11/11 PASS**) và workflow tự động deploy Supabase (`.github/workflows/supabase-deploy.yml`).
- **Chưa làm được:**
  - Chưa build file APK/IPA nhị phân trên Android Studio/Xcode và chưa cấu hình khóa IAP production trên Google Play / App Store.

### 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?
Mỗi màn tập trung dạy đúng một yếu tố mới và được kiểm chứng trực tiếp qua `npm run solve`:

| Màn | Địa danh & Yếu tố mới | Lưới | Số bước (`minMoves`) | Đỉnh khay | Tỷ lệ thắng ngẫu nhiên | Số trạng thái Solver |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Màn 1** | Hà Nội (Hồ Gươm) — Thoát xe & Ghép 3 | `4×4` | 9 | `3/7` | **100.0%** | 67 |
| **Màn 2** | Đà Nẵng — Quản lý khay 7 ô & kẹt tâm | `5×5` | 15 | `3/7` | **9.0%** | 258 |
| **Màn 3** | Huế — Rào chắn cố định | `5×5` | 18 | `3/7` | **14.4%** | 254 |
| **Màn 4** | Nha Trang — Lưới mở rộng 6×6 & rẽ làn | `6×6` | 21 | `2/7` | **9.0%** | 760 |
| **Màn 5** | TP.HCM — Hầm xe tuần tự + Barrier | `6×6` | 24 | `3/7` | **4.6%** | 458 |
| **Màn 6** | Phú Quốc (JSON-only) — Phối hợp đa hầm | `6×6` | 27 | `3/7` | **2.6%** | 837 |

- **Màn 1** chỉ dùng 3 màu nên theo nguyên lý Dirichlet khay tối đa chỉ chứa `3 × 2 = 6 < 7` xe — người mới không thể thua và nắm luật ngay lập tức.
- **Màn 5** phối hợp rào chắn và 2 hầm chui liên tục đẩy xe mới ra khi ô cửa trống. Tỷ lệ bấm ngẫu nhiên thắng chỉ còn `4.6%`, nhưng cửa hầm luôn hiển thị sẵn số lượng và chấm màu của xe kế tiếp nên **100% công bằng, giải được bằng suy luận**.

### 4. Nếu có thêm 1 tuần, bạn làm gì trước tiên?
1. **Ngày 1–2:** Bổ sung cơ chế chiều sâu mới cho các màn nâng cao (*xe khóa chìa khóa*, *đèn tín hiệu đổi hướng*, *làn đường một chiều*) theo [ROADMAP.md](./ROADMAP.md).
2. **Ngày 3–4:** Thêm bộ kiểm thử tự động (`vitest` cho core logic và `Playwright` E2E cho luồng chơi chính) và mở rộng thêm các địa danh Việt Nam (*Hội An, Sa Pa, Hạ Long*).
3. **Ngày 5–7:** Kết nối backend (Supabase/Firebase) cho Bảng xếp hạng thật, đồng bộ tài khoản và đóng gói APK/PWA hoàn chỉnh qua Capacitor.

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

## Nguồn Asset
- **Mô hình 3D & Đồ họa Canvas 2D:** Tự dựng hoàn toàn bằng Three.js (`src/render/bike-models-3d.ts`), Canvas 2D (`src/render/game-view.ts`, `src/render/theme-backdrop.ts`) và SVG nội bộ (`public/assets/`), không lấy tài nguyên từ game gốc.
- **Ảnh nền Loading (`src/assets/splash-bg.jpg`):** Ảnh minh họa riêng cho dự án.
- **Âm thanh:** SFX tổng hợp qua Web Audio API (`src/audio/sfx.ts`) và nhạc nền lưu trong `src/assets/audio/` (`home.mp3`, `gameplay.mp3`).
