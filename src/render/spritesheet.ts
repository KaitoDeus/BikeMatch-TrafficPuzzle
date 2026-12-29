import type { BikeColor, Direction } from '../core/types.ts';

export interface SpriteFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpriteAtlasConfig {
  image: string;
  /** Maps logical sprite keys (e.g. "bike-1-red", "bike-2-blue", "barrier", "garage") to frame rect */
  frames: Record<string, SpriteFrame>;
}

const DIRECTION_RADIANS: Record<Direction, number> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};

/**
 * Loads an external PNG spritesheet + JSON atlas (compatible with Kenney packs),
 * while always preloading crisp internal SVG assets as per-key fallbacks.
 */
export class SpriteSheetManager {
  private sheetImage: HTMLImageElement | null = null;
  private frames: Record<string, SpriteFrame> = {};
  private fallbackImages = new Map<string, HTMLImageElement>();
  private ready = false;

  async load(atlasUrl = './assets/spritesheet/atlas.json'): Promise<void> {
    try {
      const res = await fetch(atlasUrl);
      if (res.ok) {
        const atlas = (await res.json()) as SpriteAtlasConfig;
        const img = await this.loadImage(atlas.image);
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          this.frames = atlas.frames;
          this.sheetImage = img;
        }
      }
    } catch {
      // External PNG spritesheet is optional; SVG fallbacks load below
    }

    // Only block on SVG fallbacks if atlas failed; otherwise warm missing keys in background
    const fallbackPromise = this.preloadSvgFallbacks(Boolean(this.sheetImage));
    if (!this.sheetImage) {
      await fallbackPromise;
    } else {
      void fallbackPromise;
    }

    this.ready = true;
  }

  isReady(): boolean {
    return this.ready;
  }

  /**
   * Draws a sprite centered at `(cx, cy)` and rotated to face `direction`.
   * IMPORTANT: `localWidth` and `localHeight` are in unrotated ('up'-facing) sprite space
   * (e.g. `cellSize` wide by `cellSize * bike.length` tall) so 90-degree rotations never squash 2-cell bikes.
   */
  drawSprite(
    ctx: CanvasRenderingContext2D,
    key: string,
    cx: number,
    cy: number,
    localWidth: number,
    localHeight: number,
    direction: Direction = 'up'
  ): boolean {
    return this.drawSpriteAngle(
      ctx,
      key,
      cx,
      cy,
      localWidth,
      localHeight,
      DIRECTION_RADIANS[direction]
    );
  }

  /**
   * Draws a sprite centered at `(cx, cy)` with an arbitrary radian angle (used for smooth curved dock flight).
   */
  drawSpriteAngle(
    ctx: CanvasRenderingContext2D,
    key: string,
    cx: number,
    cy: number,
    localWidth: number,
    localHeight: number,
    angleRad: number
  ): boolean {
    if (this.sheetImage && this.frames[key]) {
      const f = this.frames[key];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angleRad);
      ctx.drawImage(
        this.sheetImage,
        f.x,
        f.y,
        f.w,
        f.h,
        -localWidth / 2,
        -localHeight / 2,
        localWidth,
        localHeight
      );
      ctx.restore();
      return true;
    }

    const fallback = this.fallbackImages.get(key);
    if (fallback && fallback.complete && fallback.naturalWidth > 0) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angleRad);
      ctx.drawImage(fallback, -localWidth / 2, -localHeight / 2, localWidth, localHeight);
      ctx.restore();
      return true;
    }

    return false;
  }

  /**
   * Parses Kenney-style XML (`<SubTexture name="..." x="..." y="..." width="..." height="..."/>`)
   * into a JSON frame map so you can drop Kenney XML directly.
   */
  static parseKenneyXml(xmlText: string): Record<string, SpriteFrame> {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const nodes = doc.querySelectorAll('SubTexture');
    const frames: Record<string, SpriteFrame> = {};
    nodes.forEach((node) => {
      const name = node.getAttribute('name');
      if (!name) return;
      frames[name] = {
        x: Number(node.getAttribute('x') ?? 0),
        y: Number(node.getAttribute('y') ?? 0),
        w: Number(node.getAttribute('width') ?? 0),
        h: Number(node.getAttribute('height') ?? 0),
      };
    });
    return frames;
  }

  private async preloadSvgFallbacks(onlyMissingFromAtlas = false): Promise<void> {
    const colors: BikeColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
    const entries: Array<[string, string]> = (
      [
        ...colors.map((c): [string, string] => [`bike-1-${c}`, `./assets/bikes/bike-1cell-${c}.svg`]),
        ...colors.map((c): [string, string] => [`bike-2-${c}`, `./assets/bikes/bike-2cell-${c}.svg`]),
        ['barrier', './assets/obstacles/barrier.svg'],
        ['garage', './assets/obstacles/garage.svg'],
      ] as Array<[string, string]>
    ).filter(([key]) => !onlyMissingFromAtlas || !this.frames[key]);

    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const img = await this.loadImage(url);
          this.fallbackImages.set(key, img);
        } catch {
          // Ignore missing optional fallback
        }
      })
    );
  }

  private loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load sprite image: ${src}`));
      img.src = src;
    });
  }
}
