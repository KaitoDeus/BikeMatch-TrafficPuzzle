import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BikeColor } from '../core/types.ts';

const TARGET_BIKE_HEIGHT = 1.18;
const glbCache = new Map<BikeColor, Promise<THREE.Group | null>>();
let manifestPromise: Promise<Partial<Record<BikeColor, string>>> | null = null;
let sharedLoader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
  }
  return sharedLoader;
}

function loadModelsManifest(): Promise<Partial<Record<BikeColor, string>>> {
  if (!manifestPromise) {
    manifestPromise = (async () => {
      try {
        const res = await fetch('./assets/models/manifest.json');
        if (!res.ok) return {};
        const ct = res.headers.get('content-type') ?? '';
        if (!ct.includes('json')) return {};
        const parsed = (await res.json()) as { models?: Partial<Record<BikeColor, string>> };
        return parsed.models ?? {};
      } catch {
        return {};
      }
    })();
  }
  return manifestPromise;
}

function normalizeModelTransform(scene: THREE.Group): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'GlbBikeWrapper';
  wrapper.add(scene);

  const box = new THREE.Box3().setFromObject(scene);
  if (box.isEmpty()) return wrapper;

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = TARGET_BIKE_HEIGHT / (size.y > 0.001 ? size.y : maxDim);

  scene.scale.setScalar(scale);
  scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  scene.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial && mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.needsUpdate = true;
        }
      }
    }
  });

  return wrapper;
}

/**
 * Loads an optional drop-in `.glb` showroom bike registered in `public/assets/models/manifest.json`.
 * Returns `null` when no entry exists so procedural bikes stay instant with zero 404 console noise.
 */
export function loadOptionalBikeGlb(color: BikeColor): Promise<THREE.Group | null> {
  const cached = glbCache.get(color);
  if (cached) return cached;

  const promise = (async (): Promise<THREE.Group | null> => {
    try {
      const models = await loadModelsManifest();
      const url = models[color];
      if (!url) return null;
      const gltf = await getLoader().loadAsync(url);
      return normalizeModelTransform(gltf.scene);
    } catch {
      return null;
    }
  })();

  glbCache.set(color, promise);
  return promise;
}
