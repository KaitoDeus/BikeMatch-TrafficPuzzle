import * as THREE from 'three';
import type { BikeColor } from '../core/types.ts';
import type { BikeModelMaterials } from './bike-geometry-3d.ts';
import type { BikeProceduralTextures } from './bike-textures-3d.ts';

// Rich automotive metallic lacquer colors calibrated under ACESFilmicToneMapping
export const PAINT_HEX: Record<BikeColor, number> = {
  blue: 0x1d4ed8,
  red: 0xb91c1c,
  green: 0x059669,
  yellow: 0xd99606,
  purple: 0x5b21b6,
  orange: 0xc2410c,
};

export function createBikeMaterials(
  paintMat: THREE.MeshPhysicalMaterial,
  t: BikeProceduralTextures
): BikeModelMaterials {
  return {
    paintMat,
    accentPaintMat: new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.24,
      metalness: 0.35,
      clearcoat: 0.9,
    }),
    matteBlackMat: new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.62,
      metalness: 0.16,
      envMapIntensity: 0.48,
    }),
    gunmetalMat: new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      roughness: 0.34,
      metalness: 0.74,
      envMapIntensity: 1.15,
    }),
    creamMat: new THREE.MeshPhysicalMaterial({
      color: 0xf4efe6,
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.95,
    }),
    chromeMat: new THREE.MeshStandardMaterial({
      color: 0xebeff4,
      metalness: 0.96,
      roughness: 0.09,
      envMapIntensity: 1.55,
    }),
    brushedAluMat: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.86,
      roughness: 0.24,
      envMapIntensity: 1.25,
    }),
    goldForkMat: new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.88,
      roughness: 0.18,
      envMapIntensity: 1.35,
    }),
    caliperMat: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.62,
      roughness: 0.26,
    }),
    trellisRedMat: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.48,
      roughness: 0.24,
    }),
    carbonMat: new THREE.MeshPhysicalMaterial({
      map: t.carbonMap,
      roughness: 0.32,
      metalness: 0.25,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    }),
    tireMat: new THREE.MeshStandardMaterial({
      color: 0x15181d,
      bumpMap: t.tireBump,
      bumpScale: 0.022,
      roughnessMap: t.tireRough,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.24,
    }),
    seatBlackMat: new THREE.MeshStandardMaterial({
      color: 0x181b20,
      bumpMap: t.leatherBump,
      bumpScale: 0.014,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.38,
    }),
    seatBrownMat: new THREE.MeshStandardMaterial({
      color: 0x5c2d12,
      bumpMap: t.leatherBump,
      bumpScale: 0.016,
      roughness: 0.58,
      metalness: 0.03,
      envMapIntensity: 0.42,
    }),
    glassClearMat: new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.34,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      envMapIntensity: 1.4,
    }),
    glassDarkMat: new THREE.MeshPhysicalMaterial({
      color: 0x0b1220,
      transparent: true,
      opacity: 0.72,
      roughness: 0.06,
      metalness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 1.35,
    }),
    mirrorGlassMat: new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.98,
      roughness: 0.03,
      envMapIntensity: 1.6,
    }),
    rotorMat: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      alphaMap: t.rotorAlpha,
      bumpMap: t.rotorBump,
      bumpScale: 0.012,
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      metalness: 0.92,
      roughness: 0.24,
    }),
    headlightLedMat: new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.1,
      roughness: 0.12,
    }),
    drlMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.25,
      roughness: 0.1,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.95,
      roughness: 0.18,
    }),
    amberMat: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.22,
    }),
    dashMat: new THREE.MeshBasicMaterial({
      map: t.dashMap,
    }),
    plateMat: new THREE.MeshStandardMaterial({
      map: t.plateMap,
      roughness: 0.4,
      metalness: 0.15,
    }),
  };
}
