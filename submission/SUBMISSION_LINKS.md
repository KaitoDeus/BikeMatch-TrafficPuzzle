# Thông Tin Nộp Bài · Bike Match – Traffic Puzzle

> **Đặt tên bài nộp theo mẫu `Builder.pdf`:** `Mã_Builder_HọTên` *(ví dụ: `LA-999999_Builder_NguyenVanA`)*

---

## Bảng tổng hợp nộp bài (Mục 3 · `Builder.pdf`)

| Hạng mục | Nội dung nộp | Trạng thái |
| :--- | :--- | :---: |
| **Bản chơi được (Link chính)** | https://bikematch-trafficpuzzle.vercel.app/ | ✅ |
| **Bản chơi được (Dự phòng GitHub Pages)** | https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/ | ✅ |
| **Mã nguồn (Public Repo)** | https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle | ✅ |
| **README một trang (4 câu hỏi)** | [README.md](./README.md) | ✅ |
| **Nhật ký dùng AI (Bảng 12 dòng)** | [AI_LOG.md](./AI_LOG.md) | ✅ |
| **Điểm cộng: Công cụ tự kiểm màn** | `npm run solve` — xem chi tiết tại [SOLVER_REPORT.txt](./SOLVER_REPORT.txt) | ✅ |
| **Video 1 phút (không bắt buộc)** | Quay trực tiếp màn hình chơi qua 5 màn trước khi gửi form | ⚪ Tuỳ chọn |

---

## Ghi chú cho buổi phỏng vấn (22–24/12)
- **Thêm màn mới không cần sửa code:** Thêm file `public/levels/level-7.json` và khai báo tên file vào `public/levels/manifest.json`, sau đó chạy `npm run solve` để kiểm chứng `SOLVABLE` & `minMoves`.
- **Kiểm tra chất lượng tự động:**
  - `npm run build` — kiểm tra TypeScript & đóng gói Vite.
  - `npm run solve` — kiểm chứng 6/6 màn giải được + bất biến Undo/Booster.
  - `npm run test:backend` — kiểm thử tự động Backend/Auth/IAP/Supabase Schema (`11/11 PASS`).
