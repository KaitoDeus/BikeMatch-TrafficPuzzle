import { Application, Container } from 'pixi.js';

export interface PixiStageHandle {
  app: Application;
  boardLayer: Container;
  fxLayer: Container;
  destroy: () => void;
}

/**
 * Starter PixiJS v8 2D WebGL/WebGPU stage adapter ready for custom 2D shaders, filters, and particles.
 */
export async function createPixiStage(host: HTMLElement): Promise<PixiStageHandle> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });

  host.appendChild(app.canvas);

  const boardLayer = new Container();
  const fxLayer = new Container();
  app.stage.addChild(boardLayer, fxLayer);

  return {
    app,
    boardLayer,
    fxLayer,
    destroy: () => {
      app.destroy(true, { children: true });
    },
  };
}
