# System Overview & Design System — Bike Match

## 1. System Overview

The system strictly separates **pure gameplay logic**, **data-driven level files**, and **UI/rendering**, allowing the exact same ruleset to run in the browser (Web) and in the headless Node.js solvability checker.

```text
public/levels/*.json (Data)
        │
        ├──► src/core/engine.ts (Pure TS Rules: exit check, 7-slot dock, match-3, win/loss)
        │          │
        │          ├──► src/solver/solve.ts (Solver CLI -> npm run solve)
        │          │
        │          └──► src/main.ts + src/ui/ (Renderer, Tween/Game-Feel, Tactile HUD)
        │
public/assets/ (Vector SVG & PBR PNG Spritesheet Assets)
```

### Core Interaction Loop
1. **Load Level:** Read `public/levels/manifest.json` -> fetch `level-N.json` -> initialize `GameState`.
2. **Tap Validation (`findBlocker` / `canBikeExit`):** Run 4-way BFS from the tapped bike toward any open cell in the bottom exit row (`y === rows - 1`). If unblocked by other bikes or `obstacles`, the bike is allowed to exit.
3. **Dock & Match (`applyTap`):** The bike leaves the grid and enters the 7-slot dock (`dockCapacity: 7`) grouped beside matching colors. Three contiguous bikes of the same color clear automatically.
4. **Win / Loss:** Win when `bikes.length === 0 && dock.length === 0 && garages empty`. Lose on `dock_full`, `timeout`, or `out_of_hearts`.

---

## 2. Art Direction (Crisp Casual Polish — Readable Contrast)

The visual style blends bright morning Vietnamese landmark vistas with a high-contrast dark asphalt puzzle grid (`#2D333B` / `#1E242D`) in the center:
- **Playful yet clean:** Warm sunlit skylines, architectural stone terraces, and PBR/isometric motorbikes frame the experience clearly on both desktop and portrait mobile screens without fatiguing the eyes during longer puzzle sessions.
- **Multi-channel readability (Color + Shape Cue):** Distinct bike silhouettes, directional facing cues, amber hazard stripes on barriers (`#FACC15` / `#64748B`), and visible key/queue badges on sequential garages.
- **Crisp assets (`public/assets/` & `src/assets/`):** High-DPI PBR spritesheet (`vehicles.png` `1024×512`), `640×640` showcase WebPs, `720×1280` `9:16` portrait backdrops, and crisp inline SVG icons (`src/ui/icons.ts`).

### Real UI & Gameplay Mockups

| Desktop 3D Showroom (`Hue`) | Mobile `390×844` (`Ha Long`) | Gameplay Mechanics (`Hoi An` & `Ha Long`) |
| :---: | :---: | :---: |
| ![Home 3D Hue](./mockups/home-hue-3d.webp) | ![Mobile Home Ha Long](./mockups/home-mobile-halong.webp) | ![Level 9 Mystery Tarps](./mockups/gameplay-l9-halong.webp) |

> See [METRICS.md](./METRICS.md) for live health checks, bundle sizes, solver curves, and codebase modularity metrics.

---

## 3. Color Tokens

| Group | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Background** | `--bg-canvas` | `#F3F1EC` | Warm neutral surface token |
| **Board** | `--board-asphalt` | `#2D333B` | High-contrast road grid surface |
| **Tray** | `--surface-tray` | `#E2DFD7` | Collection dock base token |
| **Bike Red** | `BIKE_PALETTE.red` | `#E63946` | Red bike (outline `#991B1B`) |
| **Bike Blue** | `BIKE_PALETTE.blue` | `#2563EB` | Blue bike (outline `#1E40AF`) |
| **Bike Green** | `BIKE_PALETTE.green` | `#10B981` | Green bike (outline `#065F46`) |
| **Bike Yellow** | `BIKE_PALETTE.yellow` | `#F59E0B` | Yellow bike (outline `#92400E`) |
| **Bike Purple** | `BIKE_PALETTE.purple` | `#8B5CF6` | Purple bike (outline `#5B21B6`) |
| **Bike Orange** | `BIKE_PALETTE.orange` | `#F97316` | Orange bike (outline `#9A3412`) |

---

## 4. Tactile Button Design System (`src/ui/tokens.css`)

Buttons use a **two-layer physical keycap** structure (face + solid bottom shadow `box-shadow: 0 4px 0`) that depresses `2px` on `:active`:
- `.btn-primary`: Primary action (Continue, Play Next Level).
- `.btn-secondary`: Secondary action (Restart, Level Select).
- `.btn-success`: Confirmation / pass state.
- `.btn-danger`: Reset / destructive warning.
- `.btn-icon`: Square `38×38px` utility controls (audio, help).
