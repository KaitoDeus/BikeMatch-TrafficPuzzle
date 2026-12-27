# Lộ trình Phát triển (ROADMAP)

> Kế hoạch nâng cấp tiếp theo cho **Bike Match – Traffic Puzzle**, chia theo 3 giai đoạn từ tinh chỉnh cân bằng hiện tại đến phát hành đa nền tảng.

---

## Đã hoàn thành (v1.0 – MVP)
- [x] Core Engine thuần TypeScript (`src/core/`) tách khỏi DOM/Canvas (`Traffic Unblock + 7-slot Match-3 Dock`).
- [x] 6 màn chơi dữ liệu JSON (`public/levels/level-1.json` .. `level-6.json`) kèm `manifest.json`.
- [x] CLI Solver (`npm run solve`) kiểm chứng tính giải được, độ khó Monte Carlo và bất biến Undo/Booster.
- [x] 4 Booster (`Undo`, `Shuffle`, `Park 3`, `Magnet`), hồi tim 30 phút, mở rộng ô dock thứ 8 dùng 1 lần/màn.
- [x] Garage 3D Three.js với 6 mẫu xe PBR, màn hình Profile toàn màn hình, Shop, Teams, Leaderboard, Settings & Âm thanh.
- [x] GitHub Actions CI/CD (`ci.yml`, `deploy.yml`, `auto-pr.yml`, `auto-issue-fix-bot.yml`).

---

## Giai đoạn 1: Ngắn hạn (v1.1 – Cân bằng & Công cụ Thiết kế Màn) ✅
- [x] **Cân bằng lại đường cong độ khó Màn 3 – Màn 4:**
  - Đã tinh chỉnh lại phân bổ màu sắc tại `public/levels/level-3.json` (`randomWinRate = 7.6%`, `peakDock = 4/7`) và `public/levels/level-4.json` (`randomWinRate = 6.4%`, `peakDock = 4/7`), giúp tỷ lệ thắng ngẫu nhiên giảm đơn điệu qua toàn bộ 6 màn (`100.0% → 10.8% → 7.6% → 6.4% → 4.4% → 2.6%`).
- [x] **In-browser Level Editor (`src/ui/screens/level-editor.ts`):**
  - Giao diện đặt xe 1×1, Cargo 2×1, rào chắn, hầm xe (`garages`) và bộ đếm cân bằng `% 3 === 0` ngay trên trình duyệt (mở từ màn *Vietnam Journey*).
  - Nút **Check Level (Solver)** gọi trực tiếp `validateLevelSchema`, `solveFromState()` và `estimateRandomWinRate()`, kèm **Playtest Now**, **Copy JSON** và **Download JSON**.
---

## Giai đoạn 2: Trung hạn (v1.2 – Chiều sâu Cơ chế, Địa danh & Kiểm thử)
- [x] **Tách riêng nền Phú Quốc (Màn 6) & Nha Trang (Màn 4) với Tháp Trầm Hương** (`home-bg-phuquoc.svg`, `home-bg-nhatrang.svg`).
- [x] **Cơ chế Chìa khóa mở khóa Garage (`hasKey` / `lockedByKey`)** cho Màn 5–6.
- **Mở rộng cơ chế Puzzle mới (Màn 7–25+):**
  - **Multi-Key & Colored Locks:** Nhiều chìa khóa mở các hầm Garage khác nhau; xe Cargo 2 ô trở lại ở làn rộng.
  - **Đèn tín hiệu (*Traffic Signal*) & Mystery Bike:** Đèn xanh/đỏ đóng mở làn theo lượt; xe phủ bạt chỉ lộ màu khi xe trước thoát.
  - **Daily Challenge & Remote Level Packs:** Tải màn chơi mới từ CDN/Supabase Storage không cần build lại app.
- **Mở rộng bản đồ Địa danh Việt Nam:** Bổ sung *Hội An, Sa Pa, Hạ Long, Cần Thơ* với backdrop riêng.
- **Bộ Test Tự động:** Unit test (`vitest`) cho `src/core/` & `src/state/`, kết hợp Playwright E2E smoke test.

---

## Giai đoạn 3: Dài hạn (v2.0 – Backend, Cloud Save, Guilds & Monetization)
- **Server quản lý Player & Anti-cheat (Supabase / PostgreSQL + Edge Functions):**
  - Xác thực kết quả thắng màn (`moves >= minMoves`), quản lý giao dịch Coin/Booster (`economy_ledger`) phía server.
- **Lưu trữ Save Game Hybrid (Local-First + Cloud Sync):**
  - Đọc/ghi tức thì qua `localStorage`/IndexedDB và đồng bộ lên PostgreSQL (`player_saves` JSONB) có xử lý xung đột theo tiến độ/thời gian.
- **Liên kết Tài khoản:** Guest ẩn danh mặc định, nâng cấp mượt sang **Google Sign-In**, **Apple Sign-In** (iOS) và Facebook/Email không mất dữ liệu.
- **Leaderboard thật & Guilds/Clans:**
  - Weekly Cup chia bảng 30–50 người (Redis Sorted Sets), Global All-Time, tạo/tìm kiếm Clan, xin/tặng Tim hằng ngày, Weekend Clan Chest & Safe Quick-Chat.
- **Microtransactions (IAP) & Ads:**
  - **Rewarded Video Ads** (AdMob / H5 Games Ads): xem để nhận +1 Tim, mở ô Dock thứ 8, hoặc x2 Coin thắng màn.
  - **IAP** (Google Play / App Store / Stripe + server receipt verification): *Starter City Bundle*, *Coin Packs*, *No Ads*, *Vietnam Tour Pass*.
- **Đóng gói Mobile App (Capacitor):** Build APK/AAB & iOS kèm Push Notifications gốc.

## Giai đoạn 6: Live-Service Backend, Clans Hub, Monetization & CI/CD (Đã hoàn thiện)
- [x] **Supabase PostgreSQL & Edge Functions:** Schema `001_initial_schema.sql` + tối ưu chuẩn Postgres `002_postgres_best_practices.sql` (8 FK/leaderboard indexes, `(select auth.uid())` RLS, RPC `get_global_leaderboard`), Edge Functions `verify-win` & `verify-receipt` (kèm CORS).
- [x] **Hybrid Auth & Cloud Sync:** Tự động cấp/refresh JWT phiên Guest (`ensureSupabaseSession`), upsert `player_profiles` → `player_saves`, liên kết **Google OAuth** trong Profile.
- [x] **Clans Hub, Remote Levels & Monetization:** Tạo Clan, Xin/Tặng Tim, Weekend Clan Chest, Safe Quick-Chat; Remote CDN levels fallback; Rewarded Ads & IAP (`No Ads`, `Tour Pass` adapter trên Web); `capacitor.config.json`.
- [x] **Kiểm thử & CI/CD:** `npm run test:backend` (11/11 PASS), `.env.example`, tích hợp CI & `.github/workflows/supabase-deploy.yml`.
- [x] **Hoàn thiện UX & Progression:** Màn hình chúc mừng `BIKE MATCH!` (2s) kèm pháo hoa 60fps + inline SVG xe, xóa Level Editor, khóa màn chưa vượt qua trong *Vietnam Journey*, giới hạn mũi tên xem skin đã mở ở Home, xóa toast dư thừa ở Dock.
- [x] **Hoàn thiện Social, Auth & Collection:** Liên kết **Google OAuth** (tự đồng bộ username/avatar, tự xử lý `identity_already_exists`), hộp thoại `Customize Profile` (Change Avatar / Edit Name), Leaderboard Realtime player thật (bỏ nhãn `Live Supabase Players`), Rider Teams dữ liệu thật (`003_seed_clans_and_realtime.sql`), sửa lỗi `Magnet` mở khóa Key Garage ở Màn 6, nâng cấp `Sync Cloud Save` trong Settings, và chuyển `renderScooterSkinIcon` sang inline SVG (`?raw`) để 6 mẫu xe trong Bike Collection luôn hiển thị sắc nét.
- [x] **Bộ kiểm thử tự động Vitest & Playwright E2E:** Thêm `vitest` cho `src/core/` (`tests/unit/engine.test.ts`, `tests/unit/solver.test.ts` — 8/8 PASS) và `@playwright/test` E2E cho luồng chơi chính (`tests/e2e/main-flow.spec.ts` — PASS), tích hợp đầy đủ vào `.github/workflows/ci.yml`.

## Giai đoạn 7: Đóng gói Mobile & SDK Thương mại (Sau MVP)
- [ ] Sinh thư mục native `android/` & `ios/` qua Capacitor, cấu hình build APK/IPA trên Android Studio / Xcode & GitHub Actions.
- [ ] Gắn SDK **AdMob** (`@capacitor-community/admob`) và **Google Play Billing / Apple StoreKit** (`@revenuecat/purchases-capacitor`) thật thay cho adapter Web.
