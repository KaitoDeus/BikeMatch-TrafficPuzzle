# Nhật ký dùng AI (AI Usage Log)

> Ghi nhận đầy đủ các công việc có sử dụng AI, những điểm AI làm sai/chưa đủ và cách kiểm tra, sửa lại trong suốt quá trình phát triển **Bike Match – Traffic Puzzle**.

## Bảng tóm tắt quá trình dùng AI

| Việc | Công cụ | AI làm gì | Bạn phải sửa gì |
| :--- | :--- | :--- | :--- |
| Khởi tạo dự án & cấu hình build | Antigravity | Sinh `package.json`, `tsconfig.json`, `vite.config.ts` và khung thư mục | Chuyển dữ liệu màn vào `public/levels/` thay vì `levels/` ở root để `vite build` tự copy vào `dist/`; thêm `@types/node` cho CLI solver |
| Chọn lọc & mở rộng bộ AI Skills (`85` skills) | Antigravity | Import toàn bộ `gamedev-skills/awesome-gamedev-agent-skills` (`82` skills + `router`) và `pixijs/pixijs-skills` (`pixijs`, `pixijs-sound`) vào `.agents/skills/` | Khai báo quy tắc khóa engine Web TypeScript + HTML5 Canvas 2D trong `AGENTS.md` và `CLAUDE.md` để `router` chọn đúng nhóm skill Web/Disciplines/Workflows, không trộn API của Unity/Godot/Unreal |
| Tạo SVG Assets, Design System & Prototypes | Antigravity | Tạo SVG xe 1 ô/2 ô, barrier, garage, `tokens.css`, `design-system.html` và 9 màn `prototypes.html` | Sửa `url('/assets/...')` trong CSS thành SVG data-URI để không lỗi đường dẫn khi deploy subpath; bổ sung `rollupOptions.input` đa trang |
| Sửa lỗi xoay 90° xe dài 2 ô trên Canvas | Antigravity | Viết `SpriteSheetManager.drawSprite` xoay ảnh theo hướng `up/down/left/right` | Bản đầu truyền `worldWidth, worldHeight` sau khi `ctx.rotate(±90°)` làm xe Cargo 2 ô nằm ngang bị bẹp sai tỉ lệ; sửa lại truyền kích thước local trước khi xoay và bổ sung đủ 6 màu SVG xe 2 ô |
| Sửa lỗi logic màn chơi không thể thua (Dirichlet) | Antigravity | Sinh 5 màn mẫu ban đầu (6–9 xe, chỉ dùng 2–3 màu với khay 7 ô) | Phát hiện lỗi toán học: với ≤3 màu thì khay tối đa chỉ chứa `3×2 = 6 < 7` xe trước khi tự ghép 3 nên **không bao giờ thua được**; thiết kế lại Màn 2–5 dùng 5–6 màu (15–24 xe) |
| Nâng cấp Core Engine (`garages` & `deadlock`) | Antigravity | Viết `applyTap`, `findBlocker`, cơ chế hầm xe xuất tuần tự và kiểm tra thắng/thua | Bổ sung kiểm tra thua do `deadlock` (khi trên bàn còn xe nhưng không xe nào có đường thoát) và giữ bất biến dữ liệu (immutable clone) cho Undo |
| Tối ưu thuật toán Level Solver & Gợi ý | Antigravity | Viết BFS thuần duyệt không gian trạng thái trong `solve.ts` | BFS thuần bị bùng nổ trạng thái $O(2^N)$ ở màn 21–24 xe (chạm trần 50.000 trạng thái báo sai `UNSOLVABLE`); sửa sang băm chuẩn hóa multiset khay + Heuristic Best-First Search giải màn 24 xe trong <5ms |
| Cân bằng đường cong độ khó 5 màn | Antigravity | Đề xuất bố cục 5 màn tăng dần theo số lượng xe và cơ chế mới | Chạy Monte Carlo 500 lượt ngẫu nhiên phát hiện Màn 4 (`0.0%`) khó hơn Màn 5 (`0.8%`); cân chỉnh lại màu và hàng đợi hầm xe để cả 3 chỉ số (`minMoves`, `peakDock`, `randomWinRate`) đơn điệu chặt từ Màn 1 đến Màn 5 |
| Đồng bộ Animation bay vào khay & nổ Ghép 3 | Antigravity | Viết `GameCanvasView` vẽ đường bay Bezier từ bàn chơi xuống khay 7 ô | Tránh lỗi khay xóa bộ 3 trước khi xe thứ 3 bay tới nơi: thêm `MatchSequenceAnim` giữ ảnh khay cho tới đúng khoảnh khắc xe thứ 3 chạm ô rồi mới nổ hạt & phát âm thanh hợp âm |
| Thiết kế Background Cartoon hoạt hình (Kids & Adults) | Antigravity | Vẽ vector `cartoon-city-scene.svg`, `scooter-mascot.svg` và công viên/vạch qua đường quanh bàn chơi trên Canvas | Giữ bối cảnh hoạt hình pastel tươi vui ở vùng ngoại vi nhưng giữ nguyên nền nhựa đường tối `#2D333B` trong lòng lưới để không làm giảm độ tương phản của 6 màu xe; dùng import tương đối `src/assets/` để Vite tự đóng gói chuẩn subpath |
| Mở rộng khung hình `100dvh` & tích hợp 9 màn vào game chính | Antigravity | Kéo dãn viewport trung tâm (`clamp(540px, 68vh, 680px) × 100dvh`), co giãn Canvas bằng `ResizeObserver` và đưa cả 9 màn + 4 Booster vào `index.html` | Ban đầu AI thay nền hai bên màn hình bằng gạch đá tối màu giống ảnh mẫu *Cards of the Undead*; sửa lại giữ nguyên nền thị trấn hoạt hình `cartoon-city-scene.svg` tươi sáng ở ngoài hai cánh và dùng nền chuyển sắc pastel khớp bầu trời–bãi cỏ bên trong khung game để không bị lặp hình |
| Nâng cấp màn hình Loading (Splash) phong cách hoàng hôn tốc độ | Antigravity (Nano Banana) | Sinh artwork dọc `9:16` (`splash-bg.jpg`) lấy cảm hứng từ bố cục *Bae On My Bike* và tạo SVG logo `BIKE MATCH` vàng viền nâu đậm có cánh tốc độ | Yêu cầu AI sinh ảnh **không chứa chữ/số** để tránh lỗi chính tả raster, sau đó ghép logo vector SVG `BIKE MATCH` sắc nét lên vùng trời 28% phía trên |
| Thay thế emoji hệ thống bằng bộ SVG Cartoon Icons & gỡ link nội bộ | Antigravity | Tạo `src/ui/icons.ts` gồm 29 icon SVG viền mực `#231F3E` đồng bộ cho toàn bộ menu, HUD, boosters, modal và bottom nav | Xoá các liên kết `Xem Design System` / `9-Screen Reference` khỏi modal Cài Đặt trong game, sửa `.settings-actions` sang flex để nút `Tiếp tục` ở Trang chủ giãn đều đẹp |
| Chuẩn hóa tiếng Anh toàn game & nền sân phố đặc 100% + Hero chuyển động | Antigravity | Tạo `home-plaza-scene.svg` (100% opaque), `bike-rider-hero.svg` kích thước lớn kèm CSS keyframe chuyển động trên sân Home, dịch toàn bộ UI/levels/labels sang tiếng Anh | Bỏ lớp nền bán trong suốt của `.game-viewport` để không nhìn xuyên ra background tối bên ngoài; bỏ khung tròn nhỏ nhốt mascot để phóng to xe máy + người lái trực tiếp trên mặt sân |
| Nâng cấp Home 3D Realistic, nút bấm bevel & Loading bar real-time | Antigravity (Nano Banana) | Sinh cảnh Home 3D PBR (`home-hero-3d.jpg`) tỷ lệ người thật có độ phủ bóng, nâng cấp bevel highlight cho các nút bấm và thanh Loading tự chạy 0%→100% vào Home | Bỏ nút `START GAME` và dòng chữ `Ready! 5 levels loaded.`, thay bằng `runRealtimeLoadingBar()` đồng bộ với quá trình nạp asset; thêm đổ bóng AO & glossy highlight cho xe trên Canvas |
| Chuyển Home sang Scooter 3D Pixar có mắt + chuyển động giống game gốc | Antigravity (Nano Banana) | Sinh `home-hero-3d.jpg` dạng scooter 3D dễ thương có đôi mắt to biểu cảm trên sân gạch và thêm chuyển động nhún động cơ, mây trôi, vệt sáng lướt trên nút Play | Loại bỏ hình người thật gây lệch phong cách puzzle casual; giữ nhịp nhún động cơ + CTA sheen + mây trôi mượt mà 60fps bằng CSS GPU transforms |
| Dựng Model Xe Máy 3D thật bằng Three.js trên sân phố sạch | Antigravity (Three.js + Nano Banana) | Tạo `home-bike-3d.ts` (vật liệu PBR `MeshPhysicalMaterial` clearcoat, đôi mắt 3D chớp & liếc mắt, biến thể thùng Cargo, bóng đổ `ShadowMaterial`, kéo xoay 3D) đặt trên nền phố sạch `home-hero-3d.jpg` | Thay thế ảnh xe máy tĩnh có miệng há kỳ dị bằng model 3D thật đổi màu trực tiếp khi chọn 6 mẫu xe ở Trang chủ & Garage |
| Bổ sung thư viện 3D & 2D (`three`, `pixi.js`, `gsap`) để tùy biến | Antigravity | Cài đặt `three` (`r187`), `pixi.js` (`v8.23`), `gsap` (`v3.15`) + `@types/three` và tạo `three-stage.ts`, `pixi-stage.ts` | Kiểm tra `tsc && vite build` và chuẩn hóa `app.init()` async (PixiJS v8) + `PCFSoftShadowMap` (Three.js r187) theo đúng skill trong `.agents/skills/` |

---

## Chi tiết các vấn đề kỹ thuật & cách giải quyết

### Vấn đề 1: Vite build static không copy thư mục `levels/` nếu đặt ở root
- **Hiện tượng:** Bản `vite dev` fetch `./levels/manifest.json` bình thường, nhưng bản `vite build` xuất ra `dist/` bị thiếu dữ liệu màn.
- **Cách sửa & kiểm chứng:** Đặt toàn bộ dữ liệu tại `public/levels/` để dùng chung 1 nguồn duy nhất cho `vite dev`, `vite build` (`dist/levels/`) và `npm run solve`.

### Vấn đề 2: Đường dẫn `/assets/...` tuyệt đối trong CSS và thiếu cấu hình multi-page
- **Hiện tượng:** Đường dẫn bắt đầu bằng `/` bị lỗi 404 khi host dưới thư mục con trên GitHub Pages / itch.io.
- **Cách sửa & kiểm chứng:** Chuyển nền lặp sang SVG data-URI trong `src/style.css` và khai báo đủ 3 trang (`index.html`, `design-system.html`, `prototypes.html`) trong `vite.config.ts`.

### Vấn đề 3: Lỗi toán học khiến các màn AI sinh ban đầu "không thể thua"
- **Hiện tượng:** 5 màn mẫu đầu tiên AI sinh chỉ có 6–9 xe và tối đa 3 màu, chạy `solve` ra `SOLVABLE` nhưng khi chơi thử bấm bừa kiểu gì cũng thắng.
- **Nguyên nhân:** Khay có sức chứa 7 ô và cứ 3 xe cùng màu tự xóa (mỗi màu tồn tại tối đa 2 xe trong khay). Với 3 màu, số ô chiếm tối đa là `3 × 2 = 6 < 7`, nên không bao giờ chạm ngưỡng thua 7 ô.
- **Cách sửa & kiểm chứng:** Giữ 3 màu ở duy nhất **Màn 1** (làm màn hướng dẫn an toàn `randomWinRate = 100%`), và nâng **Màn 2–5** lên 5–6 màu (15 → 18 → 21 → 24 xe) đan chéo nhau.

### Vấn đề 4: Xe Cargo dài 2 ô bị méo tỉ lệ khi xoay ngang và thiếu màu asset
- **Hiện tượng:** Xe 2 ô (`64×128`) khi hướng `left`/`right` bị vẽ dẹt ngang hoặc không hiện hình nếu dùng màu ngoài màu tím.
- **Nguyên nhân:** Truyền kích thước khung bao thế giới (`2 ô × 1 ô`) vào `ctx.drawImage` sau lệnh `ctx.rotate(±90°)` khiến trục X/Y bị đảo ngược; đồng thời thư mục `public/assets/bikes/` ban đầu chỉ có `bike-2cell-purple.svg`.
- **Cách sửa & kiểm chứng:** Luôn truyền kích thước hệ tọa độ cục bộ trước xoay (`localW = 1 ô`, `localH = length ô`) vào `SpriteSheetManager`, và tạo đủ 6 file SVG `bike-2cell-{color}.svg` + `garage.svg`.

### Vấn đề 5: Bùng nổ không gian trạng thái ở Solver & Đảo ngược độ khó Màn 4 – Màn 5
- **Hiện tượng:** Với màn 21–24 xe, BFS theo chiều rộng thuần túy duyệt hàng chục nghìn nhánh nông trước khi chạm độ sâu 24; ngoài ra bản nháp đầu của Màn 4 có tỷ lệ thắng ngẫu nhiên `0.0%` trong khi Màn 5 là `0.8%`.
- **Nguyên nhân:** Trong Bike Match, mọi lời giải thắng của màn `N` xe đều có đúng `minMoves = N` bước (mỗi lần chạm rút vĩnh viễn 1 xe), nên BFS thuần không mang lại lợi thế đường ngắn hơn mà gây nghẽn bộ nhớ.
- **Cách sửa & kiểm chứng:** Chuẩn hóa khóa trạng thái (`sortedBikeIds | garageLengths | sortedDockColorCounts`) kết hợp hàng đợi ưu tiên Heuristic (`src/core/solver.ts`), giúp giải màn 24 xe chỉ với `~379` trạng thái (<5ms, đủ nhanh để chạy trực tiếp nút **💡 Gợi ý** trên trình duyệt). Sau đó cân chỉnh lại Màn 4 (21 xe, `2.2%`) và Màn 5 (24 xe, `0.6%`) để đường cong độ khó tăng đều qua cả 5 màn.


### 7. Đồng bộ giao diện toàn bộ màn chơi & loại bỏ nền 2D lọt xuyên qua các trang phụ
- **Vấn đề gặp phải:** Các màn hình phụ (`Shop`, `Leaderboard`, `Teams`, `Garage`, `Streak Race`) và màn `Gameplay` trước đó để nền trong suốt nên lộ hình nền 2D phẳng `home-plaza-scene.svg` của `.game-viewport` ở nửa dưới màn hình, tạo khoảng trống và lệch tông với màn `Home` 3D; ngoài ra thẻ bài/bục xếp hạng vẫn dùng viền đen comic dày và chữ trắng/xám trên modal tối bị đè màu.
- **Cách sửa & kiểm chứng:** Tách nền cho từng màn (`src/style.css`): xóa `home-plaza-scene.svg` khỏi `.game-viewport`, phủ nền gradient cobalt/indigo/amber toàn chiều cao kèm họa tiết chấm sáng cho từng trang phụ và nền xanh sâu cho `Gameplay`; nâng cấp toàn bộ card, bục podium (#1 Gold / #2 Silver / #3 Bronze trong `src/main.ts`), khung xem xe Garage (`.scooter-preview-box`, `.is-equipped`), và sửa độ tương phản chữ/badge trong `.overlay-card`. Chạy `npm run build` và `npm run solve` đều pass sạch.

### 8. Căn chỉnh kích thước và vị trí model 3D trên mặt đường Home Plaza
- **Vấn đề gặp phải:** Model xe 3D Three.js (`HomeBike3DStage`) ở màn `Home` bị to quá khổ và đặt cao hơn mặt đường gạch (`y=0` nằm giữa khung hình).
- **Cách sửa & kiểm chứng:** Thu nhỏ `rootGroup` xuống `0.68` (`src/render/home-bike-3d.ts`), đẩy camera lùi nhẹ (`z=5.85`, `y=1.65`) và nâng `lookAt` lên `(0, 1.05, 0)` để bánh xe cùng bóng đổ (`ShadowMaterial` opacity `0.44`) hạ xuống nằm gọn trên mặt đường đá của `home-hero-3d.jpg`. Chạy `npm run build` và `npm run solve` đều pass.

### 9. Tích hợp Tailwind CSS v4 vào Vite & phân lớp CSS
- **Mục tiêu:** Chuyển hệ thống styling sang **Tailwind CSS v4** (`tailwindcss` + `@tailwindcss/vite`) để tối ưu viết/mở rộng UI nhanh hơn và tự động tree-shake CSS.
- **Cách triển khai:** Khai báo `tailwindcss()` trong `vite.config.ts`, thêm `@import "tailwindcss";` và `@theme` (`--font-sans: 'Fredoka'`) trong `src/style.css`, bọc CSS reset trong `@layer base` và toàn bộ nút/thẻ 3D trong `@layer components` (`src/style.css`, `src/ui/tokens.css`) để utility classes của Tailwind hoạt động đúng độ ưu tiên mà không ảnh hưởng Canvas 2D (`game-view.ts`) hay Three.js (`home-bike-3d.ts`).

### 10. Loại bỏ nền AI Slop & hiệu ứng zoom nền Home, nâng cấp độ realistic 3D cho xe
- **Vấn đề gặp phải:** Ảnh nền `home-hero-3d.jpg` mang cảm giác AI slop và có animation zoom in/out (`home-engine-idle`); bề mặt xe 3D còn thiếu texture/phản chiếu môi trường và bóng tiếp đất chưa đủ sát.
- **Cách sửa & kiểm chứng:** Thay nền Home (`src/style.css`) bằng bầu trời tĩnh sạch sẽ (bỏ hoàn toàn `home-hero-3d.jpg` và `@keyframes home-engine-idle`). Trong `src/render/home-bike-3d.ts`, tích hợp `RoomEnvironment` + `PMREMGenerator` để tạo phản chiếu PBR lên sơn `clearcoat`/chrome/kính; thêm procedural `CanvasTexture` (lát đá mặt đường + bump map, vân lốp xe, vân da yên, bóng đổ tiếp đất AO), bật `PCFSoftShadowMap` `2048x2048` + `antialias: true` + `anisotropy`, đặt bánh xe tại `y = 0` sát mặt đường 3D. Chạy `npm run build` và `npm run solve` đều pass.

### 11. Dựng thành phố 3D toàn màn hình & mặt đường nhựa thực tế phía sau xe
- **Vấn đề gặp phải:** Khung `.home-3d-stage` cũ bị cắt hình chữ nhật ở rìa và nền gạch trắng quá sáng tạo cảm giác nhựa.
- **Cách sửa & kiểm chứng:** Đưa `.home-3d-stage` thành full-bleed toàn màn hình `Home` (`position: absolute; inset: 0;` trong `index.html` & `src/style.css`), dựng lại cảnh thành phố 3D trong `src/render/home-bike-3d.ts` gồm mặt đường nhựa nhám (`roughness: 0.94`, `envMapIntensity: 0.14`, bump hạt đá), vạch kẻ đường, vỉa hè + bó vỉa bê tông, dãy tòa nhà với texture cửa sổ kính phản chiếu bầu trời, tháp chân trời, cây xanh và đèn đường trong lớp sương mù chiều sâu (`THREE.Fog`). Chạy `npm run build` và `npm run solve` đều pass.

### 12. Mô phỏng dãy phố sắc màu 3D theo tranh minh họa tham khảo
- **Mục tiêu:** Thay dãy nhà tông xám trung tính bằng dãy phố cửa hàng rực rỡ sắc màu (tím, đỏ, vàng, xanh cốm, cam, hồng, cửa cuốn xanh/vàng) kèm bầu trời xanh mây trắng, tháp cao tầng ở xa, dây điện bắc ngang, thùng rác vỉa hè và viền nét `EdgesGeometry` trong `src/render/home-bike-3d.ts`.
- **Kiểm chứng:** `npm run build` và `npm run solve` đều pass.

### 13. Nâng cấp Loading Screen với 3 xe đua cùng nhau & chữ `BIKE MATCH` cỡ lớn
- **Yêu cầu:** Dùng model scooter 3D dễ thương với 2 mắt đặt trên cụm đèn pha/tay lái (không đặt ở mặt nạ), thêm 2 xe đua cùng (xanh dương, vàng), phóng to chữ `BIKE MATCH`, bỏ `TRAFFIC PUZZLE`, tăng thanh loading 50% và sửa lỗi cắt đầu chữ `BIKE`.
- **Cách sửa & kiểm chứng:** Gen artwork mới (`src/assets/splash-bg.jpg`), chỉnh `viewBox="0 0 420 164"` & `font-size="76/78"` (`Fredoka`) trong `index.html`, tăng `.splash-bar-track` (`21px`) & `.splash-label/.splash-percent` (`19.5px`) trong `src/style.css`. Chạy `npm run build` và `npm run solve` đều pass.

### 14. Nâng cấp tạo hình model scooter 3D khớp 1:1 với nhân vật ở Loading Screen
- **Mục tiêu:** Biến model xe 3D ở màn `Home` (`src/render/home-bike-3d.ts`) giống với chiếc Vespa dễ thương trong `splash-bg.jpg`.
- **Chi tiết đã dựng thêm:**
  - Cụm đầu/đèn pha: mắt có mí sơn trùng màu thân, tròng nâu ấm + con ngươi, miệng cười tươi ngay dưới mắt, kính chắn gió cao có thanh nẹp chrome, tay phanh chrome.
  - Yếm trước (`ExtrudeGeometry` vát bo): dải kem chính giữa, lưới còi 3 thanh ngang chrome và 2 đèn xi-nhan dọc hai bên (bỏ đèn tròn thô cũ).
  - Mâm xe 5 chấu hợp kim, phuộc trước chrome, mào chắn bùn, tay xách sau chrome, mang cá tản nhiệt 3 khe và ốp pô chống bỏng.
- **Kiểm chứng:** `npm run build` và `npm run solve` đều pass.

### 15. Khôi phục model 3D cũ & xóa nụ cười trên ảnh Loading Screen
- **Yêu cầu:** Giữ lại model 3D cũ trên Home (`src/render/home-bike-3d.ts`) và xóa nụ cười ở 3 xe trên ảnh Loading, chỉ giữ lại đôi mắt.
- **Cách sửa & kiểm chứng:** Khôi phục `src/render/home-bike-3d.ts` về bản sạch ban đầu (không miệng, đèn tròn ở yếm, vị trí `z = -1.65`, không tự xoay qua lại) và cập nhật `src/assets/splash-bg.jpg` từ bản đã xóa miệng. Chạy `npm run build` và `npm run solve` đều pass.

### 16. Bỏ kéo 360 độ, thêm màn Journey chọn 5 thành phố Việt Nam & nền thành phố buổi sáng
- **Yêu cầu:** Bỏ thao tác nắm chuột kéo xoay 360 độ ở xe 3D; bỏ hàng nút chọn `Lv.1..Lv.5` ở Home; bấm trực tiếp vào chiếc xe để mở màn **Vietnam Journey** chọn màn 1–5 theo tên 5 thành phố lớn của Việt Nam (Hanoi, Da Nang, Hue, Nha Trang, Ho Chi Minh City); nâng cấp nền sau xe thành bầu trời buổi sáng có mặt trời, mây trắng và dãy thành phố rực rỡ nổi bật.
- **Cách triển khai & kiểm chứng:** Gỡ `bindPointerOrbit` khỏi `src/render/home-bike-3d.ts`, thêm sự kiện click `#home-3d-canvas` mở màn `journey` trong `src/main.ts` & `index.html`, vẽ lại `src/assets/home-city-skyline.svg` và `.screen-home` trong `src/style.css`. Chạy `npm run build` và `npm run solve` đều pass.

### 17. Sửa lỗi tràn nút Quit trong Settings, gọn HUD Gameplay & phóng to object 50%
- **Vấn đề gặp phải:** Nút `Quit` trong `.settings-actions` bị tràn khỏi viền phải của `.overlay-card`; thanh HUD gameplay còn nút `Home` và `Restart` thừa; kích thước bàn chơi và object xe trên Canvas còn nhỏ.
- **Cách sửa & kiểm chứng:** Đổi `.settings-actions` thành lưới 2 cột (`#btn-settings-resume` chiếm trọn hàng trên, `Restart` và `Quit` chia đều hàng dưới) và mở rộng `.overlay-card` lên `min(440px, 94%)`; gỡ `#btn-back-home` & `#btn-restart` khỏi HUD gameplay (giữ `Restart` & `Quit` trong pop-up Settings); tăng `maxBoardArea`, `slotSize`, `maxTrayW` và `localW/localH` (`1.15 * cellSize`) trong `src/render/game-view.ts`. Chạy `npm run build` và `npm run solve` đều pass.

### 18. Căn giữa thanh tên xe Home & thay Hint bằng tính năng Park 3 (3-slot Reserve Row)
- **Yêu cầu:** Bỏ nút chấm than `i` ở thanh chọn xe trên Home để cân giữa đối xứng; bỏ chức năng Hint và thay bằng tính năng lưu tối đa 3 chiếc xe vào 1 hàng riêng (3 ô Reserve) nằm phía trên khay dock chính.
- **Cách triển khai & kiểm chứng:** Gỡ `#btn-scooter-info` (`index.html`, `src/main.ts`); thêm `reserve` vào `GameState` (`src/core/types.ts`), `stashDockToReserve` và `applyReserveTap` vào `src/core/engine.ts`; vẽ hàng 3 ô Reserve (`renderReserveRow`) và `hitTestReserveSlot` trong `src/render/game-view.ts` để bấm vào xe đang cất có thể đưa lại xuống khay chính; đổi booster Hint sang **Park 3** (`#btn-reserve`, `pack-reserve` trong Shop). Chạy `npm run build` và `npm run solve` đều pass.

### 19. Sửa lỗi Shuffle xóa mất xe trong hàng Reserve & tối giản 4 nút Booster chỉ còn Icon lớn
- **Vấn đề gặp phải:** Khi đã `Park 3` rồi bấm `Shuffle`, hàm `shuffleBoardColors()` trong `src/core/engine.ts` trả về state mới mà thiếu trường `reserve`, làm mất toàn bộ xe đang cất ở hàng dự trữ.
- **Cách sửa & kiểm chứng:** Bổ sung `reserve: [...(state.reserve ?? [])]` vào kết quả trả về của `shuffleBoardColors()`, đồng thời bỏ nhãn text ở 4 nút Booster (`index.html`) và tăng `data-icon-size` lên `33` (+50%). Chạy `npm run build` và `npm run solve` đều pass.

### 20. Thêm 3 tim phạm lỗi, mở ô dock thứ 8 (1 lần/màn) & đồng hồ 3 phút
- **Tính năng đã bổ sung:**
  - **3 Tim phạm lỗi (`3/3`):** Hiển thị trên HUD Gameplay (`#gameplay-hearts`), mỗi lần bấm nhầm xe bị chắn làn trừ 1 tim; hết 3 tim (`out_of_hearts`) báo thua và cho chơi lại.
  - **Mở ô trống thứ 8 bằng Coin (1 lần duy nhất/màn):** Thêm `extraSlotUsed` & `unlockExtraDockSlot()` vào `src/core/engine.ts` (`src/core/types.ts`); khi đầy khay 7/7 (`dock_full`), modal cho phép dùng `150 Coins` mở thêm ô thứ 8 để chơi tiếp.
  - **Đồng hồ đếm ngược 3 phút (`03:00`):** Hiển thị trên HUD Gameplay (`#gameplay-timer`), tự tạm dừng khi mở Settings/Modal và thua nếu hết giờ (`timeout`).
- **Kiểm chứng:** `npm run build` và `npm run solve` đều pass.

### 21. Kết nối 3 track nhạc NCS (`sky-high.mp3`, `sunburst.aac`, `firefly.mp3`) & nâng cấp Settings toàn màn hình
- **Cách triển khai:** Import trực tiếp 3 file âm thanh từ `src/assets/audio/` vào `src/audio/sfx.ts` (bổ sung `src/vite-env.d.ts` khai báo `*.mp3` và `*.aac`), phát *Elektronomia – Sky High* ở Loading/Home, *Tobu & Itro – Sunburst* ở Màn 1–3 và *Jim Yosef – Firefly* ở Màn 4–5; đồng thời nâng cấp `#settings-modal` sang giao diện Settings toàn màn hình (`index.html`, `src/style.css`, `src/main.ts`).
- **Kiểm chứng:** `npm run build` và `npm run solve` đều pass.

### 22. Thực hiện Giai đoạn 1 Roadmap (Cân bằng Màn 3–4 & In-browser Level Editor)
- **Vấn đề gặp phải:** Màn 3 (`0.0%`) trước đó khó hơn Màn 4 (`18.4%`); khi thêm hàm mới vào `src/main.ts`, lần edit đầu match nhầm cả hai đoạn kết `scheduleEndModal(state)` gây lỗi trùng hàm `TS2393` (sau đó đã gỡ bỏ Smart Hint theo yêu cầu người dùng để giữ HUD gọn nhẹ).
- **Cách sửa & kiểm chứng:** Tinh chỉnh `level-3.json` (`7.6%`) và `level-4.json` (`6.4%`) đạt đường cong giảm đều qua cả 6 màn, tách riêng `src/ui/screens/level-editor.ts` & `src/styles/level-editor.css` để giữ `main.ts` gọn nhẹ. Chạy `npm run build` (`tsc && vite build`) và `npm run solve` đều pass sạch.

### 23. Thiết kế lại toàn bộ Asset Xe Máy Isometric, đồng bộ hướng & vệt khói khi chạy xuống Dock
- **Vấn đề gặp phải:** Bộ SVG top-down cũ nhìn giống bọ cánh cứng, đồng thời xe trên bàn chơi quay xuống (`Math.PI`) trong khi xe ở khay Dock và Reserve quay lên (`0`) gây lệch hướng.
- **Cách sửa & kiểm chứng:** Tạo lại toàn bộ 12 SVG xe máy 1 ô & 2 ô (`public/assets/bikes/bike-1cell-*.svg`, `bike-2cell-*.svg`) theo góc nhìn **3/4 Isometric** đầy đủ 2 bánh, phuộc, đèn pha, tay lái, gương, yên, ống xả; đồng bộ `DIR_ANGLE` (`down: 0`) để xe trên bàn chơi, khi chạy, trong Reserve và trong Dock giữ chung một hướng chuẩn; điều chỉnh tốc độ chạy xuống dock vừa phải (`exitDurationMs` 160–280ms + `flyDurationMs` 360ms), nhả vệt khói ống xả liên tục mỗi `26ms` qua `spawnExhaustPuff`, xóa chấm vàng chỉ hướng, sửa hình khối 4 mẫu xe 3D (`bike-models-3d.ts`) không đè cắt nhau, và chuyển toàn bộ xe ở Màn 4–6 (`level-4.json`..`level-6.json`) về kích thước `length: 1` đồng nhất theo yêu cầu. Chạy `npm run build` và `npm run solve` đều pass sạch.

### 24. Thiết lập hệ thống Tutorial dạng Popup Video Loop (Basics / Boosters / Obstacles) & Replay trong Settings
- **Cách triển khai:** Mở rộng popup **How to Play** (`min(95vw, 480px)`) trong `src/ui/tutorial.ts`, `src/ui/tutorial-demos.ts` và `src/styles/tutorial.css`, bỏ nhãn `DEMO LOOP`, bổ sung 3 tab minh họa động 60fps: **Basics** (thoát làn & Match 3), **Boosters** (Undo, Shuffle, Park 3, Magnet kèm icon & cách dùng), và **Obstacles** (Rào chắn & Hầm xe cho màn khó). Tự động mở tab phù hợp khi vào Màn 1 và khi lần đầu gặp Màn 3 / Màn 5, tạm dừng đồng hồ khi mở popup và giữ nút **Replay Tutorial** trong Settings.
- **Kiểm chứng:** `npm run build` (`tsc && vite build`) và `npm run solve` đều pass sạch.

### 25. Nâng cấp cơ chế thoát xe bằng tìm đường BFS 4 hướng (`findBlocker`)
- **Vấn đề gặp phải:** Logic cũ chỉ kiểm tra đường thẳng theo hướng xuống dưới (`down`), khiến những xe có khoảng trống rẽ ngang (trái/phải) để vòng ra cửa thoát phía dưới vẫn bị báo kẹt sai luật.
- **Cách sửa & kiểm chứng:** Nâng cấp `findBlocker()` trong `src/core/engine.ts` sang tìm đường BFS 4 hướng (ưu tiên xuống, rồi trái/phải, rồi lên) tới bất kỳ ô trống nào ở hàng đáy thoát xe (`y === rows - 1`) và trả về `exitPath` trong `TapOutcome` (`src/core/types.ts`). Trong `src/render/game-view.ts`, `animateTapOutcome()` và `getFlyingBikePose()` cho xe chạy mượt theo đúng các điểm `exitWaypoints` vòng qua chướng ngại vật xuống khay dock. Chạy `npm run build` và `npm run solve` (6/6 màn `SOLVABLE`, Undo & Booster invariants `PASS`) đều pass sạch.

### 26. Nâng cấp tổng thể Visuals, Key-Garage, Kinh tế 900 Coin, Khóa Level 6 & Playtest Trình duyệt
- **Cách triển khai:**
  - Sửa góc xoay bánh xe Isometric (`+24°`/`+22°`) trong 12 SVG tại `public/assets/bikes/` để bánh xe song song đúng trục thân xe.
  - Tạo texture nhựa đường procedural (`cachedRoadCanvas`), làm đa dạng ô trống (`renderEmptyRoadCells`: vạch qua đường hàng đáy, góc đỗ xe, nắp cống, vùng cảnh báo trước Garage), làm dịu sương chân trời trong `src/render/theme-backdrop.ts`, và thêm pháo hoa chiến thắng `spawnWinFireworks()` trong `src/render/game-view.ts`.
  - Bổ sung cơ chế **Key mở khóa Garage** (`hasKey`, `lockedByKey`, `unlockedGarages`) vào `src/core/` + `solver.ts` và thiết kế lại 6 màn đa dạng hình thái (`4×4`, đảo tâm, ziczac, `5×5` Garage, `5×6` Key Garage, `6×5` đại lộ 2 hầm).
  - Tăng giá mở ô thứ 8 lên `900` Coins, bỏ hiển thị tính Streak trên modal thắng (`src/ui/screens/result-modal.ts`), thêm màn hình khóa Level 6 cho Teams & Skin Collections kèm thanh tìm kiếm 6 đội (`src/ui/screens/social.ts`), và nâng cấp Web Notification ẩn/hiện theo `document.visibilityState` (`src/io/notifications.ts`).
- **Kiểm chứng:** `npm run build`, `npm run solve` (6/6 màn `SOLVABLE`) và Browser Playtest (`/web-game-playtest` tại `http://127.0.0.1:4173/`) đều pass sạch.

### 27. Tinh chỉnh Visuals chi tiết, Tách nền Nha Trang / Phú Quốc, Rules Video Loop & Đồng bộ Notification
- **Cách triển khai:**
  - Căn thẳng góc bánh xe Isometric (`10°–12°`) khớp trục phuộc trước trong `public/assets/bikes/`, phóng to biểu tượng Chìa khóa & Ổ khóa Garage trong `src/render/game-view.ts`.
  - Thay các tán cây tròn phẳng bằng cây xanh nhiều tầng có thân cành trong tất cả SVG nền (`home-city-skyline.svg`, `home-bg-danang.svg`, `home-bg-hue.svg`, `home-bg-nhatrang.svg`, `home-bg-hcmc.svg`, `home-plaza-scene.svg`), đồng thời sửa `<radialGradient>` vầng sáng mặt trời hết bị cắt cạnh.
  - Bổ sung dãy tòa nhà ven biển + **Tháp Trầm Hương** cho `home-bg-nhatrang.svg`, tách riêng `home-bg-phuquoc.svg` (`phuquoc`) cho Màn 6.
  - Thêm tab **Rules** dạng video loop 4 tình huống (Win / Dock Full / 0/3 Hearts / 00:00 Timer) ít text vào `src/ui/tutorial-demos.ts` & `src/ui/tutorial.ts`, hiển thị `Hearts Remaining` trên modal thua (`src/ui/screens/result-modal.ts`), và đồng bộ công tắc Notifications với `Notification.permission` + `navigator.permissions.query` (`src/io/notifications.ts`, `src/ui/screens/settings.ts`).
- **Kiểm chứng:** `npm run build` (`tsc && vite build`) và `npm run solve` đều pass sạch.

## 28. Triển khai Lộ trình Tương lai (Pha A, B, C — Cloud Backend, Clans Hub, Remote Levels, IAP/Ads & Capacitor)
- **Vấn đề:** Cần chuyển đổi từ lưu trữ thuần `localStorage` sang kiến trúc Hybrid Offline-First + Supabase Cloud, hỗ trợ liên kết tài khoản Guest → Google/Apple, Clans tương tác (tạo Clan, xin/tặng Tim, Weekend Clan Chest, Quick-Chat), tải màn từ Remote CDN, Rewarded Ads, IAP và cấu hình đóng gói Mobile.
- **Giải pháp:**
  - Tạo schema PostgreSQL + RLS đầy đủ tại `supabase/migrations/001_initial_schema.sql` cùng 2 Edge Functions (`supabase/functions/verify-win/index.ts`, `supabase/functions/verify-receipt/index.ts`).
  - Xây dựng `src/services/backend-client.ts` (Hybrid Cloud Sync với giải quyết xung đột theo `clearedFiles.length` / `updatedAt`, Link Identity Guest → Google/Apple, xác thực thắng màn, quản lý Clan động) và gắn vào `src/ui/screens/profile-modal.ts` & `src/ui/screens/result-modal.ts`.
  - Nâng cấp `src/ui/screens/social.ts` với Create Clan (500 Coins), Clan Heart Request/Donate (+15 Coins), Weekend Clan Chest (+500 Coins) và Safe Quick-Chat.
  - Nâng cấp `src/io/levels.ts` hỗ trợ `VITE_REMOTE_LEVELS_URL` (CDN fallback về `./levels/`), tạo `src/services/monetization.ts` (Rewarded Video Ads & IAP packs), tích hợp vào `src/ui/screens/shop.ts` và thêm `capacitor.config.json`.
  - *Lỗi phát sinh khi build:* `result-modal.ts` tham chiếu `finalState.timeLeftSec` không tồn tại trên `GameState` — đã sửa thành `Math.max(5, finalState.moves * 3)` và xác minh `npm run build` + `npm run solve` pass 100%.

## 29. Tối ưu Supabase PostgreSQL theo `supabase-postgres-best-practices`
- **Vấn đề:** `001_initial_schema.sql` chưa có index cho các cột khóa ngoại (`transactions.user_id`, `level_completions.user_id`, `clans.owner_id`, `clan_heart_requests.*`, `iap_receipts.user_id`) và các policy RLS gọi trực tiếp `auth.uid()` theo từng dòng.
- **Giải pháp:** Tạo [002_postgres_best_practices.sql](file:///d:/.BikeMatch-TrafficPuzzle/supabase/migrations/002_postgres_best_practices.sql):
  - Thêm 8 index cho toàn bộ Foreign Key, bảng xếp hạng (`score desc, first_try_wins desc`) và partial index cho `remote_levels` (`where is_active = true`).
  - Bọc `(select auth.uid())` trong toàn bộ RLS policy và giới hạn `to authenticated` để Postgres cache 1 lần/truy vấn.
  - Bổ sung RLS cho `remote_levels`, `level_completions`, `iap_receipts`, trigger tự động cập nhật `updated_at`, và hàm `public.get_global_leaderboard(p_limit)` (`SECURITY DEFINER`, `set search_path = ''`) chỉ trả về cột không nhạy cảm.

## 30. Nâng cấp Supabase Anonymous JWT Auth & Upsert `player_profiles` + `player_saves`
- **Vấn đề:** Trước đây `backend-client.ts` chỉ gửi `VITE_SUPABASE_ANON_KEY`, khiến `auth.uid()` trên Supabase trả về `NULL` và bị RLS (`to authenticated`) hoặc Edge Function `getUser()` từ chối (`401`). Ngoài ra `player_saves` có khóa ngoại tới `player_profiles(id)`.
- **Giải pháp:**
  - Thêm `ensureSupabaseSession(profile)` vào [backend-client.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/services/backend-client.ts): tự động gọi `/auth/v1/signup` (Anonymous Sign-In) hoặc `/auth/v1/token?grant_type=refresh_token`, lưu session vào `localStorage`, đồng bộ `profile.userId = user.id`.
  - `syncProfileToCloud(profile)` thực hiện upsert `player_profiles` trước rồi upsert `player_saves` với header `Authorization: Bearer <access_token>`.
  - Cập nhật `verifyLevelWinWithServer` và `purchaseIapProduct` ([monetization.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/services/monetization.ts)) gửi JWT thật tới Edge Functions `verify-win` & `verify-receipt`.

## 31. Bộ kiểm thử tự động Backend (`npm run test:backend`) & CI/CD Supabase
- **Vấn đề:** Cần có bộ kiểm thử tự động cho logic backend client, IAP, Supabase schema/RLS/Edge Functions và pipeline CI/CD tự động chạy khi push lên GitHub.
- **Giải pháp:**
  - Thêm script `"test:backend": "node --test --experimental-strip-types tests/backend/*.test.ts"` vào `package.json`.
  - Tạo [backend-client.test.ts](file:///d:/.BikeMatch-TrafficPuzzle/tests/backend/backend-client.test.ts) (kiểm tra `resolveProfileConflict`, `syncProfileToCloud`, `verifyLevelWinWithServer`, `ensureSupabaseSession`, `purchaseIapProduct`) và [supabase-schema.test.ts](file:///d:/.BikeMatch-TrafficPuzzle/tests/backend/supabase-schema.test.ts) (kiểm tra 10 bảng/view, 8 index FK, `(select auth.uid())` RLS, RPC `get_global_leaderboard`, và kiểm tra `auth.getUser()` + `401` trong Edge Functions).
  - Tích hợp `npm run test:backend` vào [.github/workflows/ci.yml](file:///d:/.BikeMatch-TrafficPuzzle/.github/workflows/ci.yml) và tạo [.github/workflows/supabase-deploy.yml](file:///d:/.BikeMatch-TrafficPuzzle/.github/workflows/supabase-deploy.yml) để tự động chạy test + `supabase db push` + deploy Edge Functions khi push lên `main` (nếu đã cấu hình Secrets).

## 32. Màn hình chúc mừng `BIKE MATCH!` (5 giây) & Pháo hoa hoàn thành màn
- **Vấn đề:** Khi hoàn thành màn chơi, popup nhận Coin hiện lên ngay sau `460ms` khiến người chơi chưa kịp cảm nhận khoảnh khắc tất cả các xe đã hợp nhau và pháo hoa chỉ lướt qua phía sau.
- **Giải pháp:**
  - Tạo [win-celebration.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/win-celebration.ts) và [win-celebration.css](file:///d:/.BikeMatch-TrafficPuzzle/src/styles/win-celebration.css) hiển thị overlay **`BIKE MATCH!`** (`ALL BIKES MATCHED!`), dải 6 mẫu xe màu sắc đồng bộ, tia sáng sunburst xoay, thanh tiến trình 5 giây và canvas pháo hoa nhiều đợt (`rockets` + `particles` 60fps).
  - Tích hợp vào `scheduleEndModal` & `clearPendingModal` trong [main.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/main.ts) và thêm `skipWinSound` vào [result-modal.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/result-modal.ts) để sau đúng 5 giây mới mở popup nhận Coin và nút Next Level.

## 33. Xóa Level Editor, Khóa màn chưa vượt qua & Giới hạn mũi tên xem Skin
- **Thay đổi:**
  - Xóa hoàn toàn nút mở Level Editor (`#btn-open-editor`), `#level-editor-modal` trong `index.html`, module `src/ui/screens/level-editor.ts` và `src/styles/level-editor.css`.
  - Cập nhật [journey.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/journey.ts): chỉ mở khóa Màn 1 (`idx === 0`) và các màn có màn liền trước nằm trong `profile.clearedFiles`; các màn chưa mở hiển thị biểu tượng khóa (`Locked`) và chặn bấm chơi.
  - Cập nhật [main.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/main.ts): mũi tên chuyển xe ở màn Home (`#btn-prev-scooter`, `#btn-next-scooter`) chỉ duyệt qua các skin đã mở khóa và ẩn khi chỉ có 1 skin khả dụng.

## 34. Link Google & Facebook (bỏ Apple) + Leaderboard Realtime Player thật
- **Thay đổi:**
  - Chuyển `AuthProvider` trong [player-profile.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/state/player-profile.ts) sang `'guest' | 'google' | 'facebook'`; cập nhật [profile-modal.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/profile-modal.ts) thành **Link Google** & **Link Facebook** (bỏ Apple).
  - Bổ sung `captureOAuthSessionFromUrl` và nâng cấp `linkAccountProvider` trong [backend-client.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/services/backend-client.ts) dùng Supabase OAuth Link Identity (`/auth/v1/user/identities/authorize`) để liên kết Google/Facebook không mất dữ liệu Guest.
  - Xóa toàn bộ danh sách đối thủ giả lập trong [social.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/social.ts); thay bằng `fetchGlobalLeaderboard` gọi RPC `get_global_leaderboard` và `subscribeLeaderboardRealtime` qua Supabase Realtime WebSocket (`public:player_profiles`).

## 35. Gỡ bỏ Link Facebook, chỉ giữ lại Guest & Link Google
- Cập nhật `AuthProvider` (`'guest' | 'google'`) trong [player-profile.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/state/player-profile.ts), [backend-client.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/services/backend-client.ts), [profile-modal.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/profile-modal.ts) và [backend-client.test.ts](file:///d:/.BikeMatch-TrafficPuzzle/tests/backend/backend-client.test.ts) để chỉ giữ lại Guest Account và Link Google.

## 36. Đồng bộ Tên & Avatar từ Google OAuth + Hộp thoại Edit Name / Change Avatar
- Thêm `avatarUrl` vào `PlayerProfile` ([player-profile.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/state/player-profile.ts)).
- Cập nhật `captureOAuthSessionFromUrl` trong [backend-client.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/services/backend-client.ts) tự động lấy `full_name`/`name` và `avatar_url`/`picture` từ Google OAuth `user_metadata` gán vào `playerName` và `avatarUrl`, đồng thời gửi `avatar_id` lên Supabase `player_profiles`.
- Hiển thị avatar thật ở cả nút Profile góc trên trái màn Home ([main.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/main.ts)) và trong Profile Modal ([profile-modal.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/profile-modal.ts)); khi bấm nút bút chì (`#btn-profile-edit-name`), mở hộp thoại lựa chọn **Change Avatar** (tải ảnh & crop 160×160) hoặc **Edit Name**.

## 37. Xóa Edit Name trong Settings & Nâng cấp nút Save Your Progress
- Xóa nút `#btn-edit-name` khỏi bảng Settings trong [index.html](file:///d:/.BikeMatch-TrafficPuzzle/index.html) và [settings.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/settings.ts) (việc đổi tên/avatar được tập trung ở Profile Modal).
- Nâng cấp nút `#btn-settings-progress` trong [settings.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/settings.ts) thành **`Sync Cloud Save`** / **`Google Cloud · Sync Now`** gọi thẳng `syncProfileToCloud(deps.profile)` kèm trạng thái `Syncing…`.

## 38. Sửa lỗi Màn 6 (`No Valid Exits!` khi dùng Magnet hút xe giữ Chìa Khóa)
- **Nguyên nhân:** Trong [engine.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/core/engine.ts) (`useMagnet`), khi người chơi dùng booster **Magnet** hút bộ 3 màu cam (bao gồm xe `b5` mang `hasKey: true` ở Màn 6), hàm chỉ xóa xe khỏi bàn mà chưa mở khóa `g.lockedByKey = false` cho hầm xe `g2`, khiến hầm bị khóa vĩnh viễn dù bàn đã trống (`No Valid Exits!`). Đồng thời vòng lặp spawn trong `useMagnet` cũng thiếu kiểm tra `g.lockedByKey`.
- **Giải pháp:** Mở khóa `g.lockedByKey = false` khi `removedBoardBikes.some((b) => b.hasKey)` và kiểm tra `if (g.lockedByKey || g.queue.length === 0) continue;` trong `useMagnet`.

## 39. Xóa nhãn Live Supabase & Đồng bộ Leaderboard / Rider Teams theo dữ liệu thật Realtime
- Tạo migration [003_seed_clans_and_realtime.sql](file:///d:/.BikeMatch-TrafficPuzzle/supabase/migrations/003_seed_clans_and_realtime.sql): seed 6 Clan Việt Nam vào `public.clans`, thêm RPC `public.get_clans_leaderboard()` đếm số thành viên thật (`clan_members`) & tổng điểm thật (`player_profiles`), và bật `supabase_realtime` cho `player_profiles`, `clans`, `clan_members`, `clan_heart_requests`.
- Bổ sung `fetchClansFromDatabase`, `joinClanInDatabase`, `createClanInDatabase` và mở rộng `subscribeLeaderboardRealtime` theo dõi cả 4 bảng trong [backend-client.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/services/backend-client.ts).
- Xóa dòng trạng thái `Live Supabase Players` khỏi [social.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/screens/social.ts) và nối cả **Leaderboard (Teams)** lẫn **Rider Teams** với dữ liệu thật & cập nhật Realtime ([main.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/main.ts)).

## 40. Sửa lỗi hình xe Bike Collection & Định vị sản phẩm cá nhân
- Chuyển dự án sang tài liệu sản phẩm phát triển cá nhân độc lập (gỡ bỏ toàn bộ tham chiếu tài liệu cũ không còn sử dụng).
- Sửa `renderScooterSkinIcon` trong [icons.ts](file:///d:/.BikeMatch-TrafficPuzzle/src/ui/icons.ts): chuyển từ `<img src="...svg">` sang inline SVG (`?raw`) và gắn tiền tố màu cho toàn bộ `id`/`url(#...)` để tránh trùng gradient ID khi render cả 6 xe trong Bike Collection.

## 41. Bổ sung bộ kiểm thử tự động Vitest & Playwright E2E
- Cài đặt `vitest` & `@playwright/test`, tạo [vitest.config.ts](file:///d:/.BikeMatch-TrafficPuzzle/vitest.config.ts) và [playwright.config.ts](file:///d:/.BikeMatch-TrafficPuzzle/playwright.config.ts).
- Viết [engine.test.ts](file:///d:/.BikeMatch-TrafficPuzzle/tests/unit/engine.test.ts) & [solver.test.ts](file:///d:/.BikeMatch-TrafficPuzzle/tests/unit/solver.test.ts) (8/8 PASS), và [main-flow.spec.ts](file:///d:/.BikeMatch-TrafficPuzzle/tests/e2e/main-flow.spec.ts) (E2E Chromium PASS).
- Tích hợp `npm run test:unit` và `npm run test:e2e` vào [.github/workflows/ci.yml](file:///d:/.BikeMatch-TrafficPuzzle/.github/workflows/ci.yml).

## 42. Sửa lỗi TypeScript `ts(2591)` cho `process` trong `playwright.config.ts`
- Thêm `import process from 'node:process';` vào [playwright.config.ts](file:///d:/.BikeMatch-TrafficPuzzle/playwright.config.ts) để tương thích cấu hình TypeScript của dự án mà không phải bật `types: ["node"]` cho bundle trình duyệt; xác minh lại `npm run build` (**PASS**) và `npm run test:e2e` (**1/1 PASS**).

## 43. Nâng cấp Visuals & Asset Pack PBR (`vehicles.png` atlas, 6 Showcase WebP, 3 City WebP & Lighting)
- **Mục tiêu:** Thay thế bộ SVG phẳng/đơn giản trên bàn chơi, vật cản, Bike Collection và nền địa danh bằng asset studio PBR bán thực tế sắc nét và đồng bộ ánh sáng.
- **Đã thực hiện:**
  - Dùng `image-generator` (Nano Banana) tạo **10 ảnh gốc**: 5 mẫu xe 3/4 isometric (`red`, `blue`, `green`, `purple`, `orange`), `barrier` bê tông phản quang vàng-đen, `garage` hầm xe thép/bê tông, và 3 nền hội họa ánh sáng sớm **Hà Nội / Đà Nẵng / Phú Quốc** (`1248×832`).
  - *Vấn đề phát sinh — Quota `RESOURCE_EXHAUSTED` (HTTP 429):* Công cụ tạo ảnh chạm giới hạn (~5h reset) trước khi tạo `bike_yellow`, 3 nền `hue`/`nhatrang`/`hcmc` và bản chỉnh sửa `splash-bg.jpg`.
  - *Cách giải quyết:*
    - Viết script Python/NumPy tách nền trắng chuẩn xác (border flood-fill + xóa lỗ hở giữa nan hoa bánh xe + khử viền halo trắng) và tạo bản **`bike-1-yellow`** bằng chuyển sắc sơn kim loại HSV từ mẫu xe `red` (giữ nguyên highlight, lốp đen, yên, chrome).
    - Đóng gói spritesheet **`public/assets/spritesheet/vehicles.png` (`1024×512` RGBA, gutter 4px)** + `atlas.json` + `asset-manifest.json` (kiểm chứng `asset_report.py --require-alpha`: **PASS**), xuất `src/assets/bikes/showcase-*.webp` (`512×512`) và `public/assets/bikes/bike-1cell-*.png` / `public/assets/obstacles/*.png`, đồng thời tối ưu `src/assets/bg-{hanoi,danang,phuquoc}.webp` (`1200×800`).
    - Xóa chữ thương hiệu thật/lỗi AI trên `splash-bg.jpg` (`Vespa`, `AIPELLAGE`, `Ninja`, `Kawasaki`) bằng nội suy hòa màu cục bộ (cập nhật cả `src/assets/splash-bg.jpg` và `public/assets/bg/splash-bg.jpg`).
    - Nâng cấp SVG atmospheric cho `home-bg-{hue,nhatrang,hcmc}.svg` (bầu trời chuyển sắc, sương mù, phản chiếu mặt nước) để tạm hài hòa cùng 3 nền WebP trong lúc chờ reset quota ảnh.
    - Nâng cấp `src/render/theme-backdrop.ts` (cover-fit full-bleed, viền sân đá vát cạnh, bỏ mảng vẽ phẳng), `src/render/game-view.ts` (bóng đổ tiếp đất AO dưới xe/vật cản, khay Dock/Reserve kim loại tối sang trọng & rõ độ tương phản), `src/render/home-bike-3d.ts` (chuyển `PCFSoftShadowMap` → `PCFShadowMap` chuẩn Three.js r187, cân chỉnh `environmentIntensity`, warm key + cool rim), `src/ui/icons.ts` (chuyển Collection sang WebP studio), `src/ui/tutorial.ts`, `src/ui/tutorial-demos.ts`, `src/state/player-profile.ts`, `src/style.css` và `index.html` (sửa luôn text tĩnh `24h cooldown` → `30m/heart`).

## 44. Hoàn thiện toàn bộ 6 Background Map Design, Sân đá lát gạch, Đường nhựa & Full-Bleed Stage
- **Mục tiêu:** Xóa khoảng cách chất lượng giữa 3 nền WebP hội họa (*Hà Nội, Đà Nẵng, Phú Quốc*) với 3 nền SVG còn lại (*Huế, Nha Trang, TP.HCM*), đồng thời nâng cấp thiết kế mặt đường, vỉa hè/sân đá, khung màn chơi full-bleed, subpages và nền desktop.
- **Đã thực hiện:**
  - *Thử nghiệm & tự loại bỏ bản procedural:* Bản nền procedural NumPy cho 3 thành phố còn lại dù mượt hơn SVG nhưng vẫn kém chân thật so với 3 ảnh hội họa đầu tiên.
  - *Nguồn ảnh mở hợp pháp từ Wikimedia Commons:* Chọn lọc 3 ảnh ban ngày sạch không đám đông — **Huế** (`CC BY 2.0`, Esmée Winnubst), **Nha Trang / Hòn Nội** (`Public domain`, Minh Duc Ly), **TP.HCM / Sông Sài Gòn & Cầu Ba Son** (`CC BY 4.0`, Alexkom000) — ghi rõ bản quyền/tác giả trong `asset-manifest.json` và `README.md`.
  - Xử lý lọc mịn giữ biên (edge-preserving painterly smoothing), cắt phao đỏ dưới đáy ảnh TP.HCM, nhuộm nhẹ bầu trời xám sang sắc xanh-vàng nắng sớm và xuất `src/assets/bg-{hue,nhatrang,hcmc}.webp` (`1200×800`, **89–105 KB/ảnh**).
  - Nâng cấp **`src/render/theme-backdrop.ts`** (sân đá granite/travertine lát ô vát cạnh có bóng đổ lớn), **`src/render/game-view.ts`** (vạch kẻ làn nét đứt, vạch dừng stop-bar trắng, mũi tên dẫn hướng xuống vạch qua đường, bó vỉa vàng-xám hai bên vai đường, cống rãnh thanh kim loại, lớp nắng xiên ấm), và **`src/style.css`** (gỡ viền trắng `.stage` để cảnh nền full-bleed sát HUD & thanh booster; thay nền chấm trơn các trang phụ bằng ảnh nền thành phố mờ chiều sâu; thêm nền toàn cảnh cho desktop `body` và căn chỉnh `background-position` theo địa danh ở Home).

## 45. Khôi phục nền ngoài Desktop & Thay xe 3D thô trên Home bằng Hero PBR `640×640`
- **Vấn đề người dùng phản hồi:** Nền ngoài desktop nên giữ nguyên gradient tối `#090e1a → #131d36`, còn trong màn Home mô hình xe Three.js đùn khối (`Aero Glide 160`) trông còn thô như nhựa và đĩa tròn xám xanh (`setupStagePad`) che mất phong cảnh phía sau.
- **Cách sửa:**
  - Khôi phục `body` trong `src/style.css` về gradient tối sạch ban đầu và căn chỉnh `background-position` của 6 bản đồ `bg-*.webp` trên `.screen-home` để lộ rõ địa danh phía sau.
  - Xuất lại 6 file `src/assets/bikes/showcase-*.webp` ở độ phân giải **640×640** (**62–74 KB/ảnh**).
  - Chuyển `HomeBike3DStage` (`src/render/home-bike-3d.ts`) sang renderer HiDPI 2D vẽ trực tiếp mẫu xe PBR sắc nét + bóng tiếp đất kép bám đúng 2 bánh + crossfade khi đổi xe + bụi sáng nhẹ (bỏ hoàn toàn đĩa tròn xanh xám và khối extrusion thô), giữ nguyên `#home-3d-canvas` clickable mở *Vietnam Journey* và API cũ.
46. **Khôi phục sân khấu 3D Three.js tương tác (nâng cấp mô hình lofted PBR) + 6 nền dọc 9:16 chuẩn tỉ lệ portrait:**
  - Người dùng phản hồi bản cutout 2D giống ảnh dán nổi trên mặt biển, cần xe trông giống mô hình 3D thật ở giữa màn hình và background chỉnh đúng tỉ lệ portrait.
  - Tạo 6 nền dọc `720×1280` (9:16) `src/assets/bg-*-portrait.webp` (`50–74 KB`/ảnh) mở rộng bầu trời mượt phía trên + giữ trọn danh thắng Việt Nam không bị cắt ngang + mặt sân đá granite / sàn gỗ teakwood (Phú Quốc) theo phối cảnh ở nửa dưới (`src/style.css` dùng `50% 72%` trên desktop và `50% 58%` ở tỉ lệ dọc hẹp `@media (max-aspect-ratio: 3 / 5)` để cả hai lốp xe luôn đứng gọn trên mặt sân).
  - Tách module 3D đúng chuẩn kiến trúc: `src/render/bike-textures-3d.ts` (353 dòng — PBR canvas maps: gai lốp chữ V, da yên xếp ly, kim loại flake sơn clearcoat, carbon weave, đĩa phanh đục lỗ, mặt đồng hồ TFT, biển số `59-BM 088.68`, AO bóng lốp/gầm), `src/render/bike-geometry-3d.ts` (651 dòng — `makeLoftedShell` uốn mặt cắt 3D thay khối đùn phẳng, lốp `LatheGeometry`, vành Y-spoke/nan hoa, đĩa phanh & heo dầu, pô `TubeGeometry` gắn gọn trong 1 group xoay, phuộc lò xo xoắn, khối động cơ tròn có cánh tản nhiệt, đèn pha bi cầu trong suốt + LED DRL), `src/render/bike-models-3d.ts` (696 dòng — dựng lại cả 6 mẫu xe), và `src/render/home-bike-3d.ts` (527 dòng — Three.js r187 `THREE.Timer`, `PCFShadowMap` `2048×2048`, `RoomEnvironment`, `ShadowMaterial` trong suốt bám đúng cao độ `baseY` của xe, kéo xoay 360° có quán tính).
  - Lỗi phát hiện khi kiểm chứng Playwright & cách sửa: (1) `attachTabSwipeGesture` (`src/ui/navigation.ts`) cướp thao tác kéo xoay 3D trên `#home-3d-canvas` nhảy sang tab `Ranks` → loại trừ `#home-3d-canvas` trong selector; (2) yếm trắng Cub 99 xoay quanh gốc tọa độ bị bung như cánh, đèn pha bị vỏ đầu xe che mất và pô có nắp chụp lệch → gộp yếm thành shell ôm cổ xe, đẩy đèn pha ra trước và gom ống xả trong 1 `Group`; (3) `shadowCatcher` nằm ở `y=0` trong khi `rootGroup.position.y > 0` làm bóng cách lốp → đồng bộ `shadowCatcher.position.y = baseY`; (4) `gunmetalMat` gắn nhầm `engineFinBump` tạo vân kẻ trên vành xe → gỡ bump map khỏi hợp kim trơn.
  - Kiểm chứng: `npm run build` PASS (`2.13s`, 0 lỗi, chunk `three` `550.96 kB` sạch warning empty chunk), `npm run solve` PASS (`6/6` màn + bất biến Undo/Booster), `npm run test:unit` `8/8` PASS, `npm run test:backend` `11/11` PASS, `npm run test:e2e` `1/1` PASS (`28.3s`), `STILL_HOME_AFTER_DRAG: 1`, `ERRORS: []`; đã kiểm duyệt ảnh live `v3_all_6_sheet.jpg`, `v2_desktop_blue_rotated.png`, `v2_mobile_blue_phuquoc.png`.
