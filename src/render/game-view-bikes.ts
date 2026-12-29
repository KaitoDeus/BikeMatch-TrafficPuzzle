import type { BikeEntity, GameState } from '../core/types.ts';
import { canBikeExit, getBikeKeyColor, isBikeHidden } from '../core/engine.ts';
import type { SpriteSheetManager } from './spritesheet.ts';
import {
  DIR_ANGLE,
  drawRoundedRect,
  easeOutCubic,
  getCellTopLeft,
  type BlockedBumpAnim,
  type BoardMetrics,
  type SpawnSlideAnim,
} from './board-types.ts';
import { renderColoredKeyBadge, renderMysteryTarp } from './board-mechanics.ts';
import { drawBikeWithFallback } from './board-vfx.ts';

export interface RenderBoardBikesParams {
  ctx: CanvasRenderingContext2D;
  sprites: SpriteSheetManager;
  state: GameState;
  m: BoardMetrics;
  clockMs: number;
  hoveredBikeId: string | null;
  hintBikeId: string | null;
  tutorialTargetBikeId: string | null;
  spawnSlides: SpawnSlideAnim[];
  blockedBump: BlockedBumpAnim | null;
  getBikeWorldCenter: (m: BoardMetrics, bike: BikeEntity) => { cx: number; cy: number };
}

export function renderBoardBikes(params: RenderBoardBikesParams): void {
  const {
    ctx,
    sprites,
    state,
    m,
    clockMs,
    hoveredBikeId,
    hintBikeId,
    tutorialTargetBikeId,
    spawnSlides,
    blockedBump,
    getBikeWorldCenter,
  } = params;

  const pulse = 0.5 + 0.5 * Math.sin(clockMs * 0.006);

  for (const bike of state.bikes) {
    const tl = getCellTopLeft(m, bike.x, bike.y);
    const isHoriz = bike.direction === 'left' || bike.direction === 'right';
    const boxW = isHoriz ? bike.length * m.cellSize + (bike.length - 1) * m.gap : m.cellSize;
    const boxH = isHoriz ? m.cellSize : bike.length * m.cellSize + (bike.length - 1) * m.gap;

    if (bike.length > 1) {
      drawRoundedRect(ctx, tl.x + 2, tl.y + 2, boxW - 4, boxH - 4, 10);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.fill();
    }

    let { cx, cy } = getBikeWorldCenter(m, bike);
    const slide = spawnSlides.find((s) => s.bikeId === bike.id);
    if (slide) {
      const fromTl = getCellTopLeft(m, slide.fromX, slide.fromY);
      const fromCx = fromTl.x + m.cellSize / 2;
      const fromCy = fromTl.y + m.cellSize / 2;
      const k = easeOutCubic(slide.elapsedMs / slide.durationMs);
      cx = fromCx + (cx - fromCx) * k;
      cy = fromCy + (cy - fromCy) * k;
    }

    if (blockedBump && blockedBump.bikeId === bike.id) {
      const t = blockedBump.elapsedMs / blockedBump.durationMs;
      const lunge = Math.sin(t * Math.PI * 2) * (1 - t) * 9;
      cx += blockedBump.dx * lunge;
      cy += blockedBump.dy * lunge;
    }

    const isExitable = state.status === 'playing' && canBikeExit(state, bike.id);
    const isHovered = hoveredBikeId === bike.id;
    const isHinted = hintBikeId === bike.id;
    const isTutorialTarget = tutorialTargetBikeId === bike.id;
    const dimForTutorial = tutorialTargetBikeId !== null && !isTutorialTarget;

    if (isHovered || isHinted) {
      drawRoundedRect(ctx, tl.x - 1, tl.y - 1, boxW + 2, boxH + 2, 11);
      ctx.lineWidth = isHinted ? 3 : 2;
      ctx.strokeStyle = isHinted ? '#FACC15' : isExitable ? '#93C5FD' : '#FCA5A5';
      ctx.stroke();
    }

    // Dedicated horizontal Cargo sprite uses world boxW x boxH at angle 0 (zero sideways tipping)
    const useHorizCargoSprite = bike.length === 2 && isHoriz;
    const localW = useHorizCargoSprite ? boxW : m.cellSize * 1.15;
    const localH = useHorizCargoSprite
      ? boxH * 1.08
      : bike.length === 2
        ? m.cellSize * 2 + m.gap + 4
        : m.cellSize * 1.15;
    const scale = isHovered && isExitable ? 1.05 : 1;

    if (!dimForTutorial && !isBikeHidden(bike)) {
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
      ctx.beginPath();
      ctx.ellipse(
        cx + 1.5,
        cy + boxH * 0.36,
        boxW * 0.38,
        Math.max(8, boxH * 0.14),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    if (dimForTutorial) {
      ctx.save();
      ctx.globalAlpha = 0.42;
    }

    if (isBikeHidden(bike)) {
      renderMysteryTarp(ctx, cx, cy, boxW, boxH, pulse);
    } else if (useHorizCargoSprite) {
      const horizKey = `bike-2h-${bike.color}`;
      const flipX = bike.direction === 'left';
      ctx.save();
      ctx.translate(cx, cy);
      if (flipX) ctx.scale(-1, 1);
      const drewDedicated = sprites.drawSpriteAngle(
        ctx,
        horizKey,
        0,
        0,
        localW * scale,
        localH * scale,
        0
      );
      ctx.restore();
      if (!drewDedicated) {
        drawBikeWithFallback(
          ctx,
          sprites,
          bike,
          cx,
          cy,
          m.cellSize * 1.15 * scale,
          (m.cellSize * 2 + m.gap + 4) * scale,
          bike.direction === 'right' ? -Math.PI / 2 : Math.PI / 2
        );
      }
    } else {
      drawBikeWithFallback(
        ctx,
        sprites,
        bike,
        cx,
        cy,
        localW * scale,
        localH * scale,
        DIR_ANGLE[bike.direction]
      );
    }

    if (dimForTutorial) ctx.restore();

    if (isTutorialTarget) {
      const ringPad = 4 + pulse * 3.5;
      drawRoundedRect(ctx, tl.x - ringPad, tl.y - ringPad, boxW + ringPad * 2, boxH + ringPad * 2, 13);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#38BDF8';
      ctx.stroke();
    }

    const keyColor = getBikeKeyColor(bike);
    if (keyColor) {
      renderColoredKeyBadge(ctx, tl.x, tl.y, boxW, pulse, keyColor);
    }

    if (isHinted) {
      const ringPad = 4 + pulse * 3;
      drawRoundedRect(ctx, tl.x - ringPad, tl.y - ringPad, boxW + ringPad * 2, boxH + ringPad * 2, 13);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#FACC15';
      ctx.stroke();
    }
  }
}

export function renderBlockerWarning(
  ctx: CanvasRenderingContext2D,
  m: BoardMetrics,
  blockedBump: BlockedBumpAnim | null
): void {
  if (!blockedBump || !blockedBump.blockerCell) return;
  const { x, y } = blockedBump.blockerCell;
  const tl = getCellTopLeft(m, x, y);
  const alpha = 1 - blockedBump.elapsedMs / blockedBump.durationMs;
  drawRoundedRect(ctx, tl.x + 1, tl.y + 1, m.cellSize - 2, m.cellSize - 2, 9);
  ctx.fillStyle = `rgba(230, 57, 70, ${0.28 * alpha})`;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = `rgba(254, 202, 202, ${0.95 * alpha})`;
  ctx.stroke();
}
