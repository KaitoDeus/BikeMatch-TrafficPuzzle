# Bike Match – Traffic Puzzle (README Một Trang)

- **Bản chơi được (Chính):** https://bikematch-trafficpuzzle.vercel.app/
- **Bản chơi được (Dự phòng):** https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/
- **Mã nguồn (GitHub):** https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle

---

### 1. Bạn chọn game nào, và vì sao?
Chọn **Car Match – Traffic Puzzle** (biến thể **Bike Match**). Cơ chế kết hợp giữa **giải tỏa kẹt xe theo làn thoát (Traffic Unblock)** và **khay ghép 3 giới hạn 7 ô (Tile Match Dock)** có luật nhân quả rõ ràng, giải được bằng suy luận thay vì may rủi. Nhờ đó toàn bộ luật chơi được tách thành module TypeScript thuần (`src/core/`) dùng chung cho cả trình duyệt (Canvas 2D) lẫn công cụ Solver CLI (`npm run solve`) để đo kiểm độ khó định lượng trong 72 giờ.

### 2. Bạn làm được gì, chưa làm được gì?
- **Đã làm được:**
  - **Core gameplay đúng luật & bất biến (`% 3 === 0`):** Thắng, thua (đầy khay 7 ô, hết 3 phút, hết 3 tim), nút chơi lại, mở ô thứ 8 bằng Coin, tìm đường thoát 4 hướng (BFS), rào chắn cố định, hầm xe tuần tự (`garages`) và cơ chế Chìa Khóa mở Garage (`lockedByKey`).
  - **4 Booster hoạt động thật:** `Undo`, `Shuffle`, `Park 3`, `Magnet` (khóa Undo sau khi dùng Magnet để tránh gian lận).
  - **Dữ liệu màn tách 100% khỏi code:** 6 màn (`level-1.json` → `level-6.json`) khai báo trong `public/levels/manifest.json`; thêm màn mới chỉ cần thêm JSON, không sửa code.
  - **Công cụ tự kiểm màn (`npm run solve` — Điểm cộng):** Tự động kiểm tra `SOLVABLE`, tính `minMoves`, `peakDock`, `randomWinRate` (500 ván ngẫu nhiên) và kiểm tra bất biến Undo/Booster.
  - **Hoàn thiện sản phẩm & Backend:** Giao diện xe Isometric + 3D Garage Three.js (6 mẫu xe, khóa skin/màn chưa mở), 6 nền địa danh Việt Nam, màn chúc mừng `BIKE MATCH!` (2s) + pháo hoa, Tutorial video loop, Supabase Cloud Save + Google OAuth (đồng bộ tên & avatar), Leaderboard & Rider Teams Realtime, bộ test `npm run test:backend` (11/11 PASS) và CI/CD GitHub Actions.
- **Chưa làm được:**
  - Chưa đóng gói file APK/IPA nhị phân qua Android Studio/Xcode và chưa gắn cổng thanh toán IAP production trên Google Play / App Store.

### 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?

| Màn | Địa danh & Yếu tố mới | Lưới | `minMoves` | Đỉnh khay | Tỷ lệ thắng ngẫu nhiên | Số trạng thái Solver |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Màn 1** | Hà Nội — Thoát xe & Ghép 3 | `4×4` | 9 | `3/7` | **100.0%** | 67 |
| **Màn 2** | Đà Nẵng — Quản lý khay 7 ô & kẹt tâm | `5×5` | 15 | `5/7` | **1.4%** | 307 |
| **Màn 3** | Huế — Rào chắn cố định | `5×5` | 18 | `5/7` | **0.4%** | 235 |
| **Màn 4** | Nha Trang — Lưới mở rộng `6×6` & rẽ làn | `6×6` | 18 | `5/7` | **0.2%** | 212 |
| **Màn 5** | TP.HCM — Hầm xe tuần tự + Key Garage | `6×6` | 24 | `4/7` | **4.0%** | 221 |
| **Màn 6** | Phú Quốc (JSON-only) — Đa hầm & Key Gate | `6×6` | 27 | `4/7` | **0.0%** | 633 |

- **Màn 1** chỉ dùng 3 màu nên theo nguyên lý Dirichlet khay tối đa chỉ chứa `3 × 2 = 6 < 7` xe — người mới không thể thua và hiểu luật ngay lập tức.
- **Màn 5** phối hợp rào chắn cố định, 2 hầm chui đẩy xe tuần tự và cơ chế **Key-Locked Garage**: cửa hầm luôn hiển thị sẵn số lượng và chấm màu xe kế tiếp nên khó nhưng **100% công bằng**.

### 4. Nếu có thêm 1 tuần, bạn làm gì trước tiên?
1. **Ngày 1–2:** Bổ sung cơ chế mới (*đèn tín hiệu đổi hướng*, *xe phủ bạt Mystery Bike*, *Daily Challenge* sinh màn tự động qua Solver).
2. **Ngày 3–4:** Mở rộng E2E Playwright tự động trên CI cho toàn bộ 6 màn và thêm các địa danh Việt Nam mới (*Hội An, Sa Pa, Hạ Long*).
3. **Ngày 5–7:** Đóng gói Android APK/AAB & iOS qua `capacitor.config.json`, tích hợp AdMob Rewarded Ads & Google Play Billing thật.

---

### Nguồn Asset
- **Đồ họa 3D, Canvas 2D & SVG:** Tự dựng hoàn toàn bằng Three.js (`src/render/bike-models-3d.ts`), Canvas 2D (`src/render/game-view.ts`, `src/render/theme-backdrop.ts`) và SVG nội bộ (`src/assets/`), không sao chép tài nguyên từ game gốc.
- **Âm thanh:** SFX tổng hợp qua Web Audio API (`src/audio/sfx.ts`) và nhạc nền lưu trong `src/assets/audio/`.
