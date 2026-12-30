---
trigger: always_on
---

# Workflow, Documentation & Git Rules

## 1. Complete-Task Pipeline (Verify → Log → Commit → Push)
Whenever a task is finished, complete all steps below in order:
1. **Verify:**
   - `npm run build` (`tsc && vite build`) passes with `0` errors.
   - `npm run solve` reports `SOLVABLE` for every level in `public/levels/manifest.json` and `PASS` on Undo & Booster invariants.
   - Run targeted suites matching touched areas: `npm run test:unit` (`src/core/`), `npm run test:backend` (`src/services/`, `supabase/`), and `npm run test:e2e` (UI, navigation, rendering).
   - For UI, 3D, or backdrop changes, capture and inspect Playwright screenshots on both desktop (`1280×720`) and mobile portrait (`390×844`) with zero console/page errors.
2. **Update docs & logs:**
   - Record bugs, regressions, edge cases, and fixes in `docs/AI_LOG.md`.
   - Update `.agents/memory/MEMORY.md` when architecture, rules, level metrics, or milestones change.
   - Update `docs/AI_SKILLS.md` whenever skills are added, removed, or updated.
3. **Commit & Push:**
   - Check `git status` and stage **only intended task files**.
   - Never commit `.env` files, secrets, tokens, `supabase/.temp/`, `*.pdf`, `playwright-report/`, `test-results/`, or `.agents/skills/`.
   - Use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, `ci:`), splitting unrelated concerns into separate commits when helpful.
   - Run `git push` to the active remote branch (`origin main` or active feature branch) immediately after committing so completed tasks are backed up and CI runs.
   - **Never** force-push (`--force`) or skip hooks (`--no-verify`) without explicit user approval.

## 2. Project Identity & Documentation Standards
- **Bike Match – Traffic Puzzle** is an independent personal project (**Personal Project**); keep all docs (`README.md`, `AGENTS.md`, `CLAUDE.md`, `MEMORY.md`, `docs/*.md`) in **English**, free of legacy assignment references, and synced with actual `npm run solve` numbers.

## 3. Skills, Visuals & Asset Hygiene
- `.agents/skills/` stays gitignored and untracked; restore the curated 25-skill set on another machine via `docs/AI_SKILLS.md`. Keep `.agents/rules/` and `.agents/memory/` tracked in Git.
- Keep desktop outer `body` backdrop as the dark midnight-slate gradient (`#090e1a → #131d36 → #070b14`).
- Keep Home backdrops in `9:16` portrait (`src/assets/bg-*-portrait.webp`) with grounded transparent `ShadowMaterial` aligned to the 3D bike's `baseY` and no opaque turntable disc covering the landmark vista.
- Record provenance and license info for any added raster/external asset in `public/assets/spritesheet/asset-manifest.json` and `README.md`.

## 4. Release & Version Tagging (SemVer)
- Every milestone release MUST update `package.json` `"version"`, add a dated section in `CHANGELOG.md`, create an **annotated Git tag** (`git tag -a vX.Y.Z -m "..."`), and push tags (`git push origin --tags`).
- `vite.config.ts` injects `__APP_VERSION__` and `__GIT_SHA__` as the single source of truth displayed inside both Game Settings (`#app-version-label`) and Ops Console footer (`#dash-version-badge`).
