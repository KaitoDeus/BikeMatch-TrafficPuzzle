# AGENTS.md

> Hướng dẫn chuẩn cho mọi AI coding agent (Antigravity, Codex, Cursor, Windsurf...) làm việc trong repo **Bike Match – Traffic Puzzle**.

## 1. Bối cảnh & Mục tiêu
- Dự án dựng lại cơ chế chính của **Car Match – Traffic Puzzle** (biến thể Bike Match) theo đề bài `Builder.pdf` (72 giờ).
- Yêu cầu cốt lõi:
  1. Gameplay đúng luật, có thắng, có thua, có nút chơi lại, điều khiển mượt.
  2. **5 màn chơi** độ khó tăng dần (`public/levels/level-1.json` .. `level-5.json`).
  3. **Dữ liệu màn tách khỏi code**: thêm màn thứ 6 không phải sửa code (chỉ thêm file JSON và khai báo trong `public/levels/manifest.json`).
  4. **Công cụ kiểm màn (Solver)**: `npm run solve` kiểm tra mọi màn có giải được (`SOLVABLE`) và tính số bước tối thiểu.
  5. **Nhật ký dùng AI**: mọi vấn đề phát sinh, lỗi AI tạo ra và cách sửa đều phải ghi lại trong `AI_LOG.md`.

## 2. Kiến trúc & Quy tắc bắt buộc
- `src/core/` — **Pure TypeScript logic** (không phụ thuộc DOM, Canvas hay PixiJS) để dùng chung cho cả trình duyệt và Node.js CLI (`src/solver/solve.ts`).
- `src/state/` — Hồ sơ người chơi (`PlayerProfile`), giá booster, streak và cooldown hồi tim 24h.
- `src/io/` — Tải dữ liệu màn JSON (`levels.ts`), thông báo Browser & Mobile (`notifications.ts`).
- `src/render/` — Canvas 2D (`game-view.ts`, `theme-backdrop.ts`), Three.js (`home-bike-3d.ts`), spritesheet.
- `src/ui/` — Icons, tokens, và controller tách riêng cho từng màn (`ui/screens/shop.ts`, `social.ts`, `settings.ts`).
- `src/solver/` — Công cụ BFS/DFS kiểm tra tính giải được của các màn chơi.
- `public/levels/` — Nguồn dữ liệu màn duy nhất cho cả `vite dev`, `vite build` (`dist/levels/`), và `npm run solve`.
- `.agents/rules/` — Quy tắc kiến trúc & giới hạn độ dài file (`architecture-and-modularity.md`: `main.ts` < 600 dòng, tối đa 1,000 dòng; mỗi module `< 500` dòng).
- `.agents/skills/` — Bộ AI Skills chuyên biệt đã import vào dự án.
- `.agents/memory/MEMORY.md` — Bộ nhớ ngữ cảnh dài hạn giữa các phiên làm việc.

### Quy tắc kiểm chứng trước khi hoàn thành bất kỳ task nào
1. Chạy `npm run build` (`tsc && vite build`) phải pass không lỗi TypeScript.
2. Chạy `npm run solve` phải báo `SOLVABLE` cho tất cả màn trong `public/levels/manifest.json`.
3. Cập nhật `AI_LOG.md` với mọi vấn đề gặp phải và cách giải quyết.
4. Cập nhật `.agents/memory/MEMORY.md` khi có thay đổi về kiến trúc, luật chơi hoặc tiến độ màn.

## 3. Bộ AI Skills đã cài đặt (`.agents/skills/` — 85 skills)
Dự án đã cài đầy đủ **82 skills + `router`** từ `gamedev-skills/awesome-gamedev-agent-skills` cùng **`pixijs` & `pixijs-sound`** từ `pixijs/pixijs-skills`:
- **Điều phối tự động:** `router` (nhận diện stack hiện tại là Web TypeScript + HTML5 Canvas 2D; **không** trộn API của Unity/Godot/Unreal/Roblox vào dự án này), `game-loop` (vòng lặp cải tiến & kiểm thử tự động).
- **Nhóm ưu tiên cho Bike Match:**
  - `puzzle` — Cơ chế puzzle, luật ghép, bất biến Undo & Solver.
  - `level-design` — Thiết kế progression 5 màn (mỗi màn dạy đúng 1 yếu tố mới).
  - `game-feel` & `game-visuals` & `create-game-assets` — Easing, tween, squash-and-stretch, thẩm mỹ hoạt hình 60fps.
  - `game-ui-ux` & `audio-design` & `save-systems` — HUD, âm thanh, lưu hồ sơ `localStorage`.
  - `input-systems` & `performance-optimization` — Pointer/touch nhạy, tối ưu render.
  - `web-game-playtest`, `prototype-fast`, `game-jam`, `itch-publish`, `game-docs` — Kiểm thử trình duyệt, tài liệu & đóng gói phát hành.
  - `pixijs`, `pixijs-rendering`, `pixijs-sound` — Sẵn sàng khi mở rộng sang WebGL/PixiJS v8.
