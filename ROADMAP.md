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

## Giai đoạn 2: Trung hạn (v1.2 – Chiều sâu Cơ chế & Tự động hóa Kiểm thử)
- **Mở rộng cơ chế Puzzle mới:**
  - **Xe khóa / Chìa khóa (*Locked Bikes*):** Cần giải phóng xe mang chìa khóa trước khi mở khóa xe bị xích.
  - **Đèn tín hiệu / Đảo chiều (*Traffic Signal*):** Xe đổi hướng di chuyển sau mỗi lượt hoặc khi kích hoạt nút chuyển làn.
  - **Làn đường một chiều & Hầm đôi:** Tăng tính chiến thuật cho các màn từ Level 10 trở lên.
- **Mở rộng bản đồ Địa danh Việt Nam:**
  - Bổ sung các chặng mới (*Hội An, Sa Pa, Hạ Long, Phú Quốc*) với backdrop riêng trong `theme-backdrop.ts` và phần thưởng mở khóa màn.
- **Bộ Test Tự động (Unit & E2E):**
  - Thêm test suite (`vitest`) kiểm tra chi tiết edge-case cho `src/core/engine.ts` và `src/state/player-profile.ts`.
  - Thêm kiểm thử E2E trên trình duyệt (Playwright) cho luồng Loading → Home → Gameplay → Win/Loss → Profile.

---

## Giai đoạn 3: Dài hạn (v2.0 – Backend Thời gian thực & Mobile Production)
- **Kết nối Backend (Supabase / Firebase):**
  - Đồng bộ hồ sơ người chơi (`PlayerProfile`), Coin, Streak và tiến độ màn lên cloud thay cho `localStorage`.
  - **Leaderboard & Rider Teams thời gian thực:** Bảng xếp hạng thật giữa người chơi và hệ thống đội nhóm trực tuyến.
- **Đóng gói Mobile App (Capacitor / PWA):**
  - Đóng gói bản build Android (APK/AAB) và iOS từ `dist/`.
  - Tích hợp Push Notifications gốc trên thiết bị di động cho thông báo hồi tim (30 phút) và nhắc nhở Streak Race.
