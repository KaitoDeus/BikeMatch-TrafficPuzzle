# Bike Match – Traffic Puzzle

> Bài tập **Builder (72h)** – Dựng lại cơ chế chính của **Car Match – Traffic Puzzle** (biến thể **Bike Match**), với 5+ màn chơi độ khó tăng dần theo các địa danh Việt Nam, dữ liệu màn JSON tách rời khỏi code, garage xe 3D Three.js và công cụ kiểm chứng màn tự động (`npm run solve`).

- **Bản chơi được (GitHub Pages):** https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/
- **Mã nguồn (GitHub):** https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle
- **Nhật ký dùng AI:** [AI_LOG.md](./AI_LOG.md) · **Hướng dẫn đóng góp:** [CONTRIBUTING.md](./CONTRIBUTING.md) · **Giấy phép:** [LICENSE](./LICENSE)

---

## Trả lời 4 câu hỏi (README một trang)

### 1. Bạn chọn game nào, và vì sao?
Chọn **Car Match – Traffic Puzzle** (biến thể **Bike Match**). Cơ chế kết hợp giữa **giải tỏa kẹt xe theo hướng mũi tên (Traffic Unblock)** và **khay ghép 3 giới hạn 7 ô (Tile Match Dock)** có luật nhân quả tường minh, không phụ thuộc may rủi. Nhờ đó có thể tách toàn bộ luật chơi thành module TypeScript thuần (`src/core/`) dùng chung cho cả trình duyệt (Canvas 2D) lẫn công cụ Solver CLI (`npm run solve`) để đo kiểm độ khó định lượng trong 72 giờ.

### 2. Bạn làm được gì, chưa làm được gì?
- **Đã làm được:**
  - **Core gameplay đúng luật & bất biến toán học (`% 3 === 0`):** Có thắng, có thua (đầy khay 7 ô, hết giờ 3 phút, hết 3 tim), nút chơi lại, mở rộng ô thứ 8 bằng Coin (1 lần/màn), xe 1 ô, xe Cargo dài 2 ô, rào chắn cố định và hầm chui xuất xe tuần tự (`garages`).
  - **4 Booster hoạt động thật:** *Hoàn tác (`Undo`)*, *Đảo màu (`Shuffle`)*, *Gửi tạm 3 xe (`Park 3`)*, *Hút bộ 3 (`Magnet` — khóa Undo sau khi dùng để đảm bảo công bằng)*.
  - **Dữ liệu màn tách 100% khỏi code:** 6 màn (`level-1.json` .. `level-6.json`) khai báo trong `public/levels/manifest.json`; thêm màn mới chỉ cần thêm JSON, không sửa dòng code nào.
  - **Công cụ kiểm màn (`npm run solve`):** Tự động kiểm tra toàn bộ màn có giải được (`SOLVABLE`), đo số bước tối thiểu (`minMoves`), đỉnh khay (`peakDock`), tỷ lệ thắng ngẫu nhiên (`randomWinRate`), cùng 1.000 bước kiểm tra bất biến Undo và 300 trạng thái Booster.
  - **Giao diện & 3D Garage:** Màn hình Loading, Trang chủ hiển thị 6 mẫu xe 3D Three.js có đôi mắt chuyển động, hệ thống Shop, Bảng xếp hạng, Đội nhóm, Bộ sưu tập, Streak Race, Cài đặt âm lượng & thông báo, cùng CI/CD + Auto-PR Bot trên GitHub Actions.
- **Chưa làm được:**
  - Bảng xếp hạng và Đội nhóm hiện lưu cục bộ (`localStorage`) kết hợp đối thủ mô phỏng, chưa nối backend thời gian thực.
  - Chưa có Level Editor kéo-thả trực quan trên trình duyệt.

### 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?
Mỗi màn tập trung dạy đúng một yếu tố mới và được kiểm chứng trực tiếp qua `npm run solve`:

| Màn | Địa danh & Yếu tố mới | Lưới | Số bước (`minMoves`) | Đỉnh khay | Tỷ lệ thắng ngẫu nhiên | Số trạng thái Solver |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Màn 1** | Hà Nội (Hồ Gươm) — Thoát xe & Ghép 3 | `4×4` | 9 | `3/7` | **100.0%** | 66 |
| **Màn 2** | Đà Nẵng — Quản lý khay 7 ô & kẹt tâm | `5×5` | 15 | `4/7` | **10.8%** | 187 |
| **Màn 3** | Huế — Rào chắn cố định | `5×5` | 18 | `5/7` | **0.0%** | 292 |
| **Màn 4** | Nha Trang — Xe Cargo dài 2 ô khóa chéo | `6×6` | 21 | `3/7` | **18.4%** | 265 |
| **Màn 5** | TP.HCM — Hầm xe tuần tự + Cargo + Barrier | `6×6` | 24 | `4/7` | **4.4%** | 304 |
| **Màn 6** | Mở rộng (JSON-only) — Phối hợp đa hầm | `6×6` | 27 | `4/7` | **2.6%** | 353 |

- **Màn 1** chỉ dùng 3 màu nên theo nguyên lý Dirichlet khay tối đa chỉ chứa `3 × 2 = 6 < 7` xe — người mới không thể thua và nắm luật ngay lập tức.
- **Màn 5** phối hợp rào chắn, xe Cargo 2 ô khóa chéo và 2 hầm chui liên tục đẩy xe mới ra khi ô cửa trống. Tỷ lệ bấm ngẫu nhiên thắng chỉ còn `4.4%`, nhưng cửa hầm luôn hiển thị sẵn số lượng và chấm màu của xe kế tiếp nên **100% công bằng, giải được bằng suy luận**.

### 4. Nếu có thêm 1 tuần, bạn làm gì trước tiên?
1. **Ngày 1–2:** Tinh chỉnh lại đường cong độ khó giữa Màn 3 và Màn 4 để tỷ lệ thắng ngẫu nhiên giảm đều hơn, đồng thời dựng **In-browser Level Editor** gắn trực tiếp `solveFromState` để tạo nhanh 20–30 màn mới.
2. **Ngày 3–4:** Bổ sung cơ chế chiều sâu mới (*xe khóa chìa khóa*, *đèn tín hiệu đổi hướng*) và hoàn thiện **Hint** gợi ý nước đi từ Solver.
3. **Ngày 5–7:** Kết nối backend (Supabase/Firebase) cho Bảng xếp hạng thật, đồng bộ tài khoản và đóng gói APK/PWA hoàn chỉnh qua Capacitor.

---

## Cách chạy & Kiểm tra dự án

```bash
npm install        # Cài đặt thư viện
npm run dev        # Chạy bản dev tại http://localhost:5173
npm run build      # Kiểm tra TypeScript (tsc) & đóng gói production vào dist/
npm run solve      # Chạy Solver kiểm tra toàn bộ màn + bất biến Undo & Booster
```

---

## Nguồn Asset
- **Mô hình 3D & Đồ họa Canvas 2D:** Tự dựng hoàn toàn bằng Three.js (`src/render/bike-models-3d.ts`), Canvas 2D (`src/render/game-view.ts`, `src/render/theme-backdrop.ts`) và SVG nội bộ (`public/assets/`), không lấy tài nguyên từ game gốc.
- **Ảnh nền Loading (`src/assets/splash-bg.jpg`):** Ảnh minh họa riêng cho dự án.
- **Âm thanh:** SFX tổng hợp qua Web Audio API (`src/audio/sfx.ts`) và nhạc nền lưu trong `src/assets/audio/` (`home.mp3`, `gameplay.mp3`).
