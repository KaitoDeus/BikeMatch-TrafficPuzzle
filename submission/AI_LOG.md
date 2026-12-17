# Nhật Ký Dùng AI (Theo Mẫu `Builder.pdf`)

| Việc | Công cụ | AI làm gì | Bạn phải sửa gì |
| :--- | :--- | :--- | :--- |
| Khởi tạo Core Engine & Luật Match-3 | Antigravity | Sinh `src/core/engine.ts` xử lý rút xe, ghép bộ 3 và kiểm tra thắng/thua | Bổ sung BFS tìm đường thoát 4 hướng và tính toán `exitPath` để không bị kẹt sai |
| Logic Booster `Undo` & `Magnet` | Antigravity | Cài đặt 4 booster (`Undo`, `Shuffle`, `Park 3`, `Magnet`) | Sửa lỗi cho phép bấm `Undo` khi hết Coin và khóa `Undo` sau khi dùng `Magnet` |
| Sinh & cân bằng 6 màn chơi JSON | Antigravity | Gợi ý layout `level-1.json` → `level-6.json` theo chủ đề địa danh Việt Nam | Dùng `npm run solve` đo `randomWinRate`, chỉnh lại vị trí rào chắn & hầm xe để Màn 6 giải được |
| Cơ chế Key-Locked Garage + Magnet | Antigravity | Ghép cơ chế `hasKey` mở khóa hầm xe với `useMagnet` | Sửa lỗi ở Màn 6: khi `Magnet` hút xe giữ chìa khóa (`b5`) phải mở khóa `g.lockedByKey` |
| Thiết kế xe Isometric & 3D Garage | Antigravity | Dựng mô hình xe 3D Three.js và sprite xe Isometric | Sửa góc xoay bánh xe bị ngược, bỏ chi tiết thừa/mắt giả và đồng bộ hướng thoát |
| Tách kiến trúc & giảm file phình to | Antigravity | Gom nhiều controller vào `main.ts` khiến file vượt 1.000 dòng | Tách thành `ui/screens/*.ts`, `state/`, `io/`, `services/` và đặt rule `< 1,000` dòng |
| Tutorial & Màn hình thắng `BIKE MATCH!` | Antigravity | Sinh popup tutorial tĩnh và dùng thẻ `<img>` SVG cho hàng xe chúc mừng | Đổi tutorial sang video loop trực quan, thay `<img>` bằng inline SVG để không lỗi text `alt` |
| Tích hợp Supabase Auth & Cloud Save | Antigravity | Viết `backend-client.ts` gọi REST `/rest/v1/player_saves` bằng anon key | Thêm `ensureSupabaseSession` lấy JWT thật, upsert `player_profiles` trước `player_saves` |
| Google OAuth & Edge Functions CORS | Antigravity | Tạo Edge Functions `verify-win`, `verify-receipt` và nút Link Google | Thêm `CORS_HEADERS` vào mọi response HTTP và tự fallback đăng nhập khi `identity_already_exists` |
| Leaderboard & Rider Teams Realtime | Antigravity | Dùng dữ liệu mẫu tĩnh (`Minh Vespa`, `28/30 members`) cho UI | Tạo `003_seed_clans_and_realtime.sql`, RPC `get_clans_leaderboard` & WebSocket Realtime |
| Bộ kiểm thử Backend & CI/CD | Antigravity | Viết workflow `supabase-deploy.yml` chạy `supabase db push` | Bổ sung cờ `--remote --include-all` vì Supabase CLI mặc định trỏ local `127.0.0.1:54322` |
| Kiểm tra trình duyệt E2E (Playtest) | Antigravity | Chạy playtest tự động qua các màn Home, Profile, Shop, Gameplay | Phát hiện lỗi CORS `verify-receipt`, `Sync Cloud` thiếu trạng thái loading và toast Dock dư thừa |
