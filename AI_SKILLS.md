# AI Skills — Setup & Quick Import Guide (`Bike Match – Traffic Puzzle`)

> `.agents/skills/` is gitignored (`.gitignore`) to keep the repository lean. On a new machine, run the commands below to re-import the exact **25 curated skills** used by this project.

---

## 1. Upstream Repositories

| Source | GitHub Repository | Count |
| :--- | :--- | :---: |
| **GameDev Agent Skills** | https://github.com/gamedev-skills/awesome-gamedev-agent-skills | 21 skills |
| **PixiJS Official Skills** | https://github.com/pixijs/pixijs-skills | 2 skills |
| **Supabase Agent Skills** | https://github.com/supabase/agent-skills | 2 skills |

---

## 2. Quick Setup on a New Machine

### Option A: `npx skills` CLI (recommended if Node.js is installed)

```bash
# 1. Install 21 core skills from awesome-gamedev-agent-skills
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill router game-loop web-game-playtest game-docs puzzle level-design input-systems game-feel game-visuals create-game-assets game-ui-ux audio-design shader-programming camera-systems threejs-scene-setup threejs-materials-lighting threejs-gltf-loading pixijs-rendering save-systems performance-optimization itch-publish

# 2. Install 2 official PixiJS skills
npx skills add pixijs/pixijs-skills --skill pixijs pixijs-sound

# 3. Install 2 official Supabase skills
npx skills add supabase/agent-skills --skill supabase supabase-postgres-best-practices
```

### Option B: Git Clone & Copy (PowerShell — Windows)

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

> Note: If upstream directory layouts change later, inspect the subdirectories under `$tmp/<repo>/` before copying.

### Option C: Git Clone & Copy (Bash — macOS / Linux)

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

## 3. Curated 25 Skills Breakdown

### Routing & Testing (4)
| Skill | Source | Purpose in Bike Match |
| :--- | :--- | :--- |
| `router` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Detects the Web TS + Canvas 2D + Three.js stack and routes tasks cleanly |
| `game-loop` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Iterative build, playtest, and polish workflow |
| `web-game-playtest` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Playwright browser verification, screenshots, and console error checks |
| `game-docs` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Keeping design docs synchronized with source code |

### Puzzle Mechanics, Level Design & Controls (3)
| Skill | Source | Purpose in Bike Match |
| :--- | :--- | :--- |
| `puzzle` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Exit rules, match-3 dock, Undo immutability, and solver checks |
| `level-design` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Progression pacing, key-locked garages, and JSON difficulty tuning |
| `input-systems` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Pointer/touch handling, 3D drag orbit, and tab-swipe conflict avoidance |

### Visuals, Assets, Juice, UI & Audio (7)
| Skill | Source | Purpose in Bike Match |
| :--- | :--- | :--- |
| `game-feel` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Easing, tweens, squash-and-stretch, fireworks, and tap feedback |
| `game-visuals` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Lighting, shadows, materials, and before/after visual review |
| `create-game-assets` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Art direction, alpha cutouts, atlas QA, and license/provenance manifests |
| `game-ui-ux` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | HUD layout, 9-screen flow, portrait/desktop responsiveness, and safe areas |
| `audio-design` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Web Audio API SFX mixing and background music balance |
| `shader-programming` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Shader math for future custom visual effects |
| `camera-systems` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | 3/4 camera framing across desktop and portrait viewports |

### Web 3D & 2D Rendering (6)
| Skill | Source | Purpose in Bike Match |
| :--- | :--- | :--- |
| `threejs-scene-setup` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Three.js r187 (`THREE.Timer`, resize, `WebGLRenderer`, context loss) |
| `threejs-materials-lighting` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | PBR clearcoat, `RoomEnvironment`, `PCFShadowMap`, and tone mapping |
| `threejs-gltf-loading` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Ready for importing real `.glb` motorbike assets into the 3D showroom |
| `pixijs-rendering` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Optional WebGL PixiJS v8 integration (`pixi.js` installed) |
| `pixijs` | [pixijs-skills](https://github.com/pixijs/pixijs-skills) | Official PixiJS v8 API reference |
| `pixijs-sound` | [pixijs-skills](https://github.com/pixijs/pixijs-skills) | `@pixi/sound` reference if migrating audio later |

### Saves, Performance & Publishing (3)
| Skill | Source | Purpose in Bike Match |
| :--- | :--- | :--- |
| `save-systems` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | `localStorage` serialization, migration, and hybrid save sync |
| `performance-optimization` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | HiDPI scaling, draw calls, and `visibilitychange` loop pausing |
| `itch-publish` | [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Packaging and publishing the static Web build (`dist/`) |

### Backend & Database (2)
| Skill | Source | Purpose in Bike Match |
| :--- | :--- | :--- |
| `supabase` | [supabase/agent-skills](https://github.com/supabase/agent-skills) | Anonymous/Google OAuth, Edge Functions, RLS, and Realtime |
| `supabase-postgres-best-practices` | [supabase/agent-skills](https://github.com/supabase/agent-skills) | Postgres schema design, FK indexes, `(select auth.uid())` RLS, and RPCs |

---

## 4. Pruned Skills

**62 unrelated skills** (Unity, Godot, Unreal, Roblox, Bevy, Defold, Ebitengine, LÖVE, pygame, Phaser, FPS, RPG, card-game, tower-defense, visual-novel, dialogue-systems, platformer, roguelike, survival-crafting, physics-tuning, AI behavior trees, game-jam, and Steam publishing) were removed to reduce agent context noise. Re-install any of them from https://github.com/gamedev-skills/awesome-gamedev-agent-skills if needed later.

---

## 5. Git Notes

- `.agents/skills/` is **gitignored** and untracked (`git rm -r --cached .agents/skills`), so future commits will not push skill files to GitHub.
- `.agents/memory/` and `.agents/rules/` remain tracked in Git because they contain project-specific architecture memory and rules.
