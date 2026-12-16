import * as THREE from 'three';

export interface ThreeStageHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  dispose: () => void;
}

/**
 * Starter Three.js 3D scene adapter (r187+ pattern) ready for custom 3D boards or vehicle previews.
 */
export function createThreeStage(canvas: HTMLCanvasElement): ThreeStageHandle {
  const width = canvas.clientWidth || 420;
  const height = canvas.clientHeight || 520;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 7.5, 6.5);
  camera.lookAt(0, 0, 0);

  const hemi = new THREE.HemisphereLight(0xfff7ed, 0x334155, 1.1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(5, 10, 6);
  sun.castShadow = true;
  scene.add(sun);

  const onResize = () => {
    const w = canvas.clientWidth || width;
    const h = canvas.clientHeight || height;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener('resize', onResize);

  return {
    scene,
    camera,
    renderer,
    dispose: () => {
      window.removeEventListener('resize', onResize);
      renderer.setAnimationLoop(null);
      renderer.dispose();
    },
  };
}
