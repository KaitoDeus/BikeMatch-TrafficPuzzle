import * as THREE from 'three';
import type { BikeColor } from '../core/types.ts';
import type { BikeModelMaterials } from './bike-geometry-3d.ts';
import { buildClassicModels } from './bike-models-classic-3d.ts';
import { buildSportModels } from './bike-models-sport-3d.ts';

export interface BuiltBikeModels {
  models: Record<BikeColor, THREE.Group>;
}

/**
 * Builds 6 sculpted, showroom-grade 3D motorcycle models.
 * Ground = Y=0, Front = +Z, Rear = -Z.
 */
export function buildAllBikeModels(mats: BikeModelMaterials): BuiltBikeModels {
  const { yellow, blue, red } = buildClassicModels(mats);
  const { green, orange, purple } = buildSportModels(mats);
  return {
    models: { blue, red, green, yellow, purple, orange },
  };
}
