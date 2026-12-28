# Contributing to Bike Match – Traffic Puzzle

Thank you for your interest in contributing! This project follows a clean modular architecture so gameplay logic, rendering, and level data stay decoupled and easy to verify.

## 1. Getting Started

1. Fork the repository and clone your fork:
   ```bash
   git clone https://github.com/KaitoDeus/BikeMatch-TrafficPuzzle.git
   cd BikeMatch-TrafficPuzzle
   npm install
   ```
2. Create a descriptive branch from `main`:
   ```bash
   git checkout -b feat/my-feature
   ```
   Supported branch prefixes: `feat/`, `fix/`, `docs/`, `chore/`, `refactor/`, `ci/`.
   > Note: Pushing any non-`main` branch triggers the **Auto PR Bot** workflow, which opens a Pull Request to `main` automatically if one does not already exist.

## 2. Project Architecture Rules

- **`src/core/`** — Pure TypeScript game rules and types (`types.ts`, `engine.ts`, `solver.ts`). **Zero** DOM, Canvas, `window`, or `localStorage` dependencies so `npm run solve` runs identically in Node.js.
- **`src/state/`** — Player progression, booster economy, and persistence (`player-profile.ts`).
- **`src/render/`** — Canvas 2D board renderer (`game-view.ts`, `theme-backdrop.ts`) and Three.js 3D models (`bike-models-3d.ts`, `home-bike-3d.ts`).
- **`src/ui/`** — Screen controllers (`ui/screens/*.ts`), icons, and design tokens.
- **`public/levels/`** — Data-only JSON level definitions (`manifest.json` and `level-*.json`). Adding a new level must never require editing `.ts` files.
- Keep `src/main.ts` slim (`< 600` lines) and individual modules modular (`< 500` lines; `< 800` lines for renderers).

## 3. Adding a New Level

1. Create `public/levels/level-N.json` following the existing level schema.
2. Register `"level-N.json"` in `public/levels/manifest.json`.
3. Run `npm run solve` to confirm the level reports `SOLVABLE` and preserves all invariants.

## 4. Commit & Pull Request Checklist

We follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` new gameplay mechanic, level, or UI feature
- `fix:` bug fix in logic, rendering, or UI
- `docs:` documentation updates (`README.md`, `docs/AI_LOG.md`, etc.)
- `ci:` GitHub Actions workflow or automation changes

Before pushing or marking a PR ready for review, verify locally:
```bash
npm run build   # TypeScript type-check (tsc) + Vite production build
npm run solve   # Solver check for all levels + Undo & Booster invariants
```

## 5. License

By contributing, you agree that your contributions will be licensed under the [MIT License](../LICENSE).
