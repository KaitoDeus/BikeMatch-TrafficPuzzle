# AGENTS.md

> Hướng dẫn chuẩn cho mọi AI coding agent (Antigravity, Codex, Cursor, Windsurf...) làm việc trong repo **Bike Match – Traffic Puzzle**.

## 1. Bối cảnh & Mục tiêu
- Sản phẩm phát triển cá nhân độc lập (**Personal Project**) thuộc thể loại traffic-unblock kết hợp 7-slot match-3 dock lấy bối cảnh các địa danh Việt Nam.
- Nguyên tắc cốt lõi:
  1. Gameplay đúng luật, có thắng, có thua, có nút chơi lại, điều khiển mượt trên cả desktop và mobile.
  2. **Dữ liệu màn tách khỏi code**: `public/levels/level-1.json` .. `level-6.json` khai báo qua `public/levels/manifest.json`; thêm màn mới không phải sửa code (chỉ thêm file JSON và đăng ký trong `manifest.json`).
  3. **Công cụ kiểm màn (Solver)**: `npm run solve` kiểm tra mọi màn có giải được (`SOLVABLE`), tính `minMoves`, `randomWinRate` và kiểm tra bất biến Undo / Booster.
  4. **Nhật ký kỹ thuật & AI**: mọi vấn đề phát sinh, lỗi phát hiện khi kiểm thử và cách sửa đều được ghi lại trong `AI_LOG.md`.

## 2. Kiến trúc & Quy tắc bắt buộc
- `src/core/` — **Pure TypeScript logic** (không phụ thuộc DOM, Canvas hay PixiJS) để dùng chung cho cả trình duyệt và Node.js CLI (`src/solver/solve.ts`).
- `src/state/` — Hồ sơ người chơi (`PlayerProfile`), giá booster, streak và cơ chế hồi tim 30 phút.
- `src/io/` — Tải dữ liệu màn JSON (`levels.ts`), thông báo Browser & Mobile (`notifications.ts`).
- `src/render/` — Canvas 2D (`game-view.ts`, `theme-backdrop.ts`, `spritesheet.ts`), Three.js 3D showroom (`bike-textures-3d.ts`, `bike-geometry-3d.ts`, `bike-models-3d.ts`, `home-bike-3d.ts`).
- `src/services/` — Hybrid Supabase client (`backend-client.ts`) và monetization adapter (`monetization.ts`).
- `src/ui/` — Icons, tokens, và controller tách riêng cho từng màn (`ui/screens/shop.ts`, `social.ts`, `settings.ts`).
- `src/solver/` — Công cụ BFS/DFS kiểm tra tính giải được của các màn chơi.
- `public/levels/` — Nguồn dữ liệu màn duy nhất cho cả `vite dev`, `vite build` (`dist/levels/`), và `npm run solve`.
- `.agents/rules/` — Quy tắc kiến trúc (`architecture-and-modularity.md`: `main.ts` < 600 dòng, tối đa 1,000 dòng; mỗi module `< 500` dòng) và quy trình Git/kiểm chứng (`workflow-and-git.md`: commit & push sau mỗi task hoàn thành).
- `.agents/skills/` — Bộ **25 AI Skills** chọn lọc (đã ẩn khỏi Git qua `.gitignore`; danh sách & link import nhanh tại [AI_SKILLS.md](./AI_SKILLS.md)).
- `.agents/memory/MEMORY.md` — Bộ nhớ ngữ cảnh dài hạn giữa các phiên làm việc.

### Quy tắc kiểm chứng & hoàn thành task (xem chi tiết tại `.agents/rules/workflow-and-git.md`)
1. Chạy `npm run build` (`tsc && vite build`) phải pass không lỗi TypeScript.
2. Chạy `npm run solve` phải báo `SOLVABLE` cho tất cả màn trong `public/levels/manifest.json` (và chạy thêm `test:unit` / `test:backend` / `test:e2e` tương ứng vùng code đã sửa).
3. Cập nhật `AI_LOG.md` với mọi vấn đề gặp phải và cách giải quyết; cập nhật `.agents/memory/MEMORY.md` khi đổi kiến trúc/luật/màn và `AI_SKILLS.md` khi đổi skills.
4. **Commit (Conventional Commits) & `git push` sau mỗi task hoàn thành** (tuyệt đối không commit `.env`, secrets, `supabase/.temp/`, `*.pdf` hay `.agents/skills/`; không force-push).

## 3. Bộ AI Skills chọn lọc (`.agents/skills/` — 25 skills, gitignored)
Xem hướng dẫn & link tải chi tiết tại [AI_SKILLS.md](./AI_SKILLS.md) (từ `gamedev-skills/awesome-gamedev-agent-skills`, `pixijs/pixijs-skills`, và `supabase/agent-skills`).
- **Điều phối & Kiểm thử:** `router` (giữ stack khóa chặt ở Web TypeScript + HTML5 Canvas 2D + Three.js), `game-loop`, `web-game-playtest`, `game-docs`.
- **Gameplay & Puzzle:** `puzzle`, `level-design`, `input-systems`.
- **Đồ họa, Asset, UI & Âm thanh:** `game-feel`, `game-visuals`, `create-game-assets`, `game-ui-ux`, `audio-design`, `shader-programming`, `camera-systems`.
- **Web 3D/2D:** `threejs-scene-setup`, `threejs-materials-lighting`, `threejs-gltf-loading`, `pixijs-rendering`, `pixijs`, `pixijs-sound`.
- **Lưu trữ, Hiệu năng, Phát hành & Backend:** `save-systems`, `performance-optimization`, `itch-publish`, `supabase`, `supabase-postgres-best-practices`.
