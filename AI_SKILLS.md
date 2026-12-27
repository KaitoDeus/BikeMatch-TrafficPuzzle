# AI Skills — Hướng dẫn Cài đặt & Import Nhanh (`Bike Match – Traffic Puzzle`)

> Thư mục `.agents/skills/` đã được ẩn khỏi Git (`.gitignore`) để giữ repository gọn nhẹ. Khi chuyển sang máy mới, chỉ cần mở file này và chạy các lệnh bên dưới để import lại đúng **25 skills cần thiết** cho dự án.

---

## 1. Danh sách 3 nguồn Repository chính

| Nguồn | Repository GitHub | Số lượng |
| :--- | :--- | :---: |
| **GameDev Agent Skills** | https://github.com/gamedev-skills/awesome-gamedev-agent-skills | 21 skills |
| **PixiJS Official Skills** | https://github.com/pixijs/pixijs-skills | 2 skills |
| **Supabase Agent Skills** | https://github.com/supabase/agent-skills | 2 skills |

---

## 2. Cài đặt nhanh trên máy mới

### Cách A: Dùng `npx skills` (khuyên dùng nếu máy có Node.js)

```bash
# 1. Cài 21 skills cốt lõi từ awesome-gamedev-agent-skills
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill router game-loop web-game-playtest game-docs puzzle level-design input-systems game-feel game-visuals create-game-assets game-ui-ux audio-design shader-programming camera-systems threejs-scene-setup threejs-materials-lighting threejs-gltf-loading pixijs-rendering save-systems performance-optimization itch-publish

# 2. Cài 2 skills chính thức từ PixiJS
npx skills add pixijs/pixijs-skills --skill pixijs pixijs-sound

# 3. Cài 2 skills chính thức từ Supabase
npx skills add supabase/agent-skills --skill supabase supabase-postgres-best-practices
```

### Cách B: Clone bằng Git & copy vào `.agents/skills/` (PowerShell — Windows)

```powershell
$tmp = Join-Path $env:TEMP "bikematch-skills"
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
New-Item -ItemType Directory -Force -Path ".agents/skills", $tmp | Out-Null

git clone --depth 1 https://github.com/gamedev-skills/awesome-gamedev-agent-skills.git "$tmp/gamedev"
git clone --depth 1 https://github.com/pixijs/pixijs-skills.git "$tmp/pixijs"
git clone --depth 1 https://github.com/supabase/agent-skills.git "$tmp/supabase"

$gamedevSkills = @(
  "router","game-loop","web-game-playtest","game-docs",
  "puzzle","level-design","input-systems",
  "game-feel","game-visuals","create-game-assets","game-ui-ux","audio-design","shader-programming","camera-systems",
  "threejs-scene-setup","threejs-materials-lighting","threejs-gltf-loading","pixijs-rendering",
  "save-systems","performance-optimization","itch-publish"
)
foreach ($s in $gamedevSkills) {
  Copy-Item -Recurse -Force "$tmp/gamedev/skills/$s" ".agents/skills/$s"
}

foreach ($s in @("pixijs","pixijs-sound")) {
  Copy-Item -Recurse -Force "$tmp/pixijs/skills/$s" ".agents/skills/$s"
}

foreach ($s in @("supabase","supabase-postgres-best-practices")) {
  Copy-Item -Recurse -Force "$tmp/supabase/skills/$s" ".agents/skills/$s"
}

Remove-Item -Recurse -Force $tmp
```

> Lưu ý: Nếu cấu trúc thư mục con trong repo nguồn thay đổi về sau, kiểm tra trực tiếp tên thư mục bên trong `$tmp/<repo>/` (hoặc cài qua link `SKILL.md` ở bảng dưới).

### Cách C: Clone bằng Git & copy vào `.agents/skills/` (Bash — macOS / Linux)

```bash
TMP_DIR=$(mktemp -d)
mkdir -p .agents/skills

git clone --depth 1 https://github.com/gamedev-skills/awesome-gamedev-agent-skills.git "$TMP_DIR/gamedev"
git clone --depth 1 https://github.com/pixijs/pixijs-skills.git "$TMP_DIR/pixijs"
git clone --depth 1 https://github.com/supabase/agent-skills.git "$TMP_DIR/supabase"

for s in router game-loop web-game-playtest game-docs puzzle level-design input-systems \
         game-feel game-visuals create-game-assets game-ui-ux audio-design shader-programming camera-systems \
         threejs-scene-setup threejs-materials-lighting threejs-gltf-loading pixijs-rendering \
         save-systems performance-optimization itch-publish; do
  cp -r "$TMP_DIR/gamedev/skills/$s" ".agents/skills/$s"
done

for s in pixijs pixijs-sound; do
  cp -r "$TMP_DIR/pixijs/skills/$s" ".agents/skills/$s"
done

for s in supabase supabase-postgres-best-practices; do
  cp -r "$TMP_DIR/supabase/skills/$s" ".agents/skills/$s"
done

rm -rf "$TMP_DIR"
```

---

## 3. Chi tiết 25 Skills được giữ lại cho dự án

### Điều phối & Kiểm thử (4)
| Skill | Nguồn | Vai trò trong Bike Match |
| :--- | :--- | :--- |
| `router` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Nhận diện stack Web TS + Canvas 2D + Three.js, điều phối đúng skill |
| `game-loop` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Quy trình phát triển, playtest và hoàn thiện lặp lại |
| `web-game-playtest` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Kiểm thử trình duyệt bằng Playwright, ảnh chụp và console error |
| `game-docs` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Đồng bộ tài liệu thiết kế với codebase |

### Cơ chế Puzzle, Màn chơi & Điều khiển (3)
| Skill | Nguồn | Vai trò trong Bike Match |
| :--- | :--- | :--- |
| `puzzle` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Luật thoát xe, match-3 dock, bất biến Undo & Solver |
| `level-design` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Thiết kế progression, khóa/mở hầm xe, độ khó JSON |
| `input-systems` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Pointer/touch, drag xoay 3D, chống xung đột vuốt tab |

### Đồ họa, Asset, Juice, UI & Âm thanh (7)
| Skill | Nguồn | Vai trò trong Bike Match |
| :--- | :--- | :--- |
| `game-feel` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Easing, tween, squash-and-stretch, pháo hoa, phản hồi chạm |
| `game-visuals` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Ánh sáng, bóng đổ, vật liệu và kiểm chứng before/after |
| `create-game-assets` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Định hướng mỹ thuật, cutout alpha, QA spritesheet, provenance |
| `game-ui-ux` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | HUD, menu 9 màn, responsive portrait/desktop, safe area |
| `audio-design` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Cân bằng SFX Web Audio API & nhạc nền |
| `shader-programming` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Kỹ thuật shader khi nâng cấp hiệu ứng |
| `camera-systems` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Căn góc camera 3/4, tỉ lệ portrait/desktop cho showroom 3D |

### Web Rendering 3D & 2D (6)
| Skill | Nguồn | Vai trò trong Bike Match |
| :--- | :--- | :--- |
| `threejs-scene-setup` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Three.js r187 (`THREE.Timer`, resize, `WebGLRenderer`, context loss) |
| `threejs-materials-lighting` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | PBR clearcoat, `RoomEnvironment`, `PCFShadowMap`, tone mapping |
| `threejs-gltf-loading` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Sẵn sàng khi thay mô hình `.glb` thật vào showroom 3D |
| `pixijs-rendering` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Tích hợp/mở rộng WebGL PixiJS v8 (`pixi.js` đã cài sẵn) |
| `pixijs` | [pixijs-skills](https://github.com/pixijs/pixijs-skills) | Tài liệu tham chiếu chính thức PixiJS v8 |
| `pixijs-sound` | [pixijs-skills](https://github.com/pixijs/pixijs-skills) | Tham chiếu `@pixi/sound` nếu chuyển đổi hệ thống âm thanh |

### Lưu trữ, Hiệu năng & Phát hành (3)
| Skill | Nguồn | Vai trò trong Bike Match |
| :--- | :--- | :--- |
| `save-systems` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Tuần tự hóa `localStorage`, migration & đồng bộ hybrid save |
| `performance-optimization` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Tối ưu HiDPI, draw calls, pause loop `visibilitychange` |
| `itch-publish` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Đóng gói & phát hành bản Web static (`dist/`) |

### Backend & Cơ sở dữ liệu (2)
| Skill | Nguồn | Vai trò trong Bike Match |
| :--- | :--- | :--- |
| `supabase` | [supabase/agent-skills](https://github.com/supabase/agent-skills) | Auth Anonymous/Google OAuth, Edge Functions, RLS, Realtime |
| `supabase-postgres-best-practices` | [supabase/agent-skills](https://github.com/supabase/agent-skills) | Tối ưu schema PostgreSQL, FK indexes, `(select auth.uid())` RLS, RPC |

---

## 4. Các skills đã gỡ khỏi máy (không dùng cho stack này)

Đã lược bỏ **62 skills** không liên quan (Unity, Godot, Unreal, Roblox, Bevy, Defold, Ebitengine, LÖVE, pygame, Phaser, FPS, RPG, card-game, tower-defense, visual-novel, dialogue-systems, platformer, roguelike, survival-crafting, physics-tuning, AI behavior trees, game-jam, Steam publish) để giảm nhiễu context cho agent. Nếu sau này cần dùng lại, chỉ cần tải từ https://github.com/gamedev-skills/awesome-gamedev-agent-skills.

---

## 5. Lưu ý Git

- `.agents/skills/` **đã được thêm vào `.gitignore`** và gỡ khỏi Git index (`git rm -r --cached .agents/skills`), nên các commit sau này sẽ **không** đẩy thư mục skills lên GitHub.
- Hai thư mục `.agents/memory/` và `.agents/rules/` vẫn được giữ trong Git vì chứa bộ nhớ kiến trúc và quy chuẩn code riêng của dự án.
