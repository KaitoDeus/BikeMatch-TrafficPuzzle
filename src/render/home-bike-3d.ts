import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BikeColor } from '../core/types.ts';
import { buildAllBikeModels, type BikeEyeRig } from './bike-models-3d.ts';

const PAINT_HEX: Record<BikeColor, number> = {
  blue: 0x2563eb,
  red: 0xe63946,
  green: 0x10b981,
  yellow: 0xf59e0b,
  purple: 0x8b5cf6,
  orange: 0xf97316,
};

function createAsphaltPadTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 252);
  grad.addColorStop(0.0, 'rgba(51, 65, 85, 0.96)');
  grad.addColorStop(0.58, 'rgba(30, 41, 59, 0.88)');
  grad.addColorStop(0.84, 'rgba(15, 23, 42, 0.45)');
  grad.addColorStop(1.0, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const x = (i * 73 + (i % 19) * 31) % size;
    const y = (i * 137 + (i % 23) * 17) % size;
    const dx = x - 256;
    const dy = y - 256;
    if (dx * dx + dy * dy > 220 * 220) continue;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(256, 256, 155, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createLeatherTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const x = (i * 37) % size;
    const y = (i * 89) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

function createTireTreadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 4;
  for (let y = 0; y < 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y + 8);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 120);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.78)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.38)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

/**
 * 3D Studio Asphalt Stage + Real 3D Mesh Multi-Model Motorcycle Showcase (Three.js PBR + RoomEnvironment).
 */
export class HomeBike3DStage {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private rootGroup = new THREE.Group();
  private chassisGroup = new THREE.Group();
  private paintMat: THREE.MeshPhysicalMaterial;
  private modelGroups: Record<BikeColor, THREE.Group> = {} as Record<BikeColor, THREE.Group>;
  private eyeRigs: BikeEyeRig[] = [];

  private rafId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private nextBlinkAt = 2.2;
  private blinkTimer = -1;
  private targetYaw = -0.62;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, 360 / 640, 0.1, 30);
    this.camera.position.set(0.16, 1.54, 4.18);
    this.camera.lookAt(0, 0.44, -1.65);

    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: PAINT_HEX.blue,
      roughness: 0.14,
      metalness: 0.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.45,
    });

    this.setupLights();
    this.setupStagePad();
    this.buildMotorbikes();
    this.refreshSize();

    window.addEventListener('resize', () => this.refreshSize());
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.refreshSize());
      this.resizeObserver.observe(canvas.parentElement);
    }
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.82);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 2.5);
    sun.position.set(3.5, 6.8, 3.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 18;
    sun.shadow.camera.left = -2.5;
    sun.shadow.camera.right = 2.5;
    sun.shadow.camera.top = 2.5;
    sun.shadow.camera.bottom = -2.5;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x60a5fa, 1.3);
    rim.position.set(-4.0, 2.8, -4.5);
    this.scene.add(rim);
  }

  private setupStagePad(): void {
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const padTex = createAsphaltPadTexture(maxAniso);

    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshStandardMaterial({
        map: padTex,
        transparent: true,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.14,
        depthWrite: false,
      })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0, -1.65);
    pad.receiveShadow = true;
    this.scene.add(pad);

    const shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 6),
      new THREE.ShadowMaterial({ opacity: 0.42 })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.set(0, 0.001, -1.65);
    shadowCatcher.receiveShadow = true;
    this.scene.add(shadowCatcher);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 2.25),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.rotation.z = this.targetYaw;
    contactShadow.position.set(0, 0.004, 0);
    this.rootGroup.add(contactShadow);
  }

  private buildMotorbikes(): void {
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const leatherBump = createLeatherTexture(maxAniso);
    const treadBump = createTireTreadTexture(maxAniso);

    const built = buildAllBikeModels({
      paintMat: this.paintMat,
      matteBlackMat: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.48,
        metalness: 0.28,
        envMapIntensity: 0.6,
      }),
      creamMat: new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        roughness: 0.2,
        metalness: 0.12,
        clearcoat: 0.85,
        envMapIntensity: 1.0,
      }),
      chromeMat: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.94,
        roughness: 0.12,
        envMapIntensity: 1.35,
      }),
      goldForkMat: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.85,
        roughness: 0.2,
        envMapIntensity: 1.25,
      }),
      trellisRedMat: new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        metalness: 0.45,
        roughness: 0.28,
      }),
      tireMat: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        bumpMap: treadBump,
        bumpScale: 0.018,
        roughness: 0.88,
        metalness: 0.04,
        envMapIntensity: 0.25,
      }),
      seatBlackMat: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        bumpMap: leatherBump,
        bumpScale: 0.014,
        roughness: 0.72,
        metalness: 0.05,
        envMapIntensity: 0.35,
      }),
      seatBrownMat: new THREE.MeshStandardMaterial({
        color: 0x451a03,
        bumpMap: leatherBump,
        bumpScale: 0.014,
        roughness: 0.72,
        metalness: 0.04,
        envMapIntensity: 0.3,
      }),
      glassDarkMat: new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.76,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        envMapIntensity: 1.2,
      }),
      headlightMat: new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.85,
        roughness: 0.14,
      }),
      taillightMat: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      }),
    });

    this.modelGroups = built.models;
    this.eyeRigs = built.eyeRigs;

    for (const [key, grp] of Object.entries(this.modelGroups)) {
      grp.visible = key === 'blue';
      this.chassisGroup.add(grp);
    }

    this.rootGroup.add(this.chassisGroup);
    this.rootGroup.rotation.y = this.targetYaw;
    this.rootGroup.scale.setScalar(0.68);
    this.rootGroup.position.set(0, 0, -1.65);
    this.scene.add(this.rootGroup);
  }

  setBikeSpec(color: BikeColor, _isCargo: boolean): void {
    this.paintMat.color.setHex(PAINT_HEX[color]);
    for (const [key, grp] of Object.entries(this.modelGroups)) {
      grp.visible = key === color;
    }
  }

  refreshSize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent?.getBoundingClientRect();
    const w = Math.max(220, Math.floor(rect?.width ?? 360));
    const h = Math.max(220, Math.floor(rect?.height ?? 640));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  start(): void {
    this.clock.start();
    const loop = () => {
      const dt = Math.min(0.05, this.clock.getDelta());
      this.elapsed += dt;

      this.rootGroup.rotation.y = this.targetYaw;

      const bounce = Math.sin(this.elapsed * 3.1);
      this.chassisGroup.position.y = Math.max(0, bounce) * 0.01;
      this.chassisGroup.scale.y = 1 + bounce * 0.004;

      const lookX = Math.sin(this.elapsed * 1.15) * 0.024;
      for (const rig of this.eyeRigs) {
        rig.leftPupil.position.x = lookX;
        rig.rightPupil.position.x = lookX;
      }

      if (this.blinkTimer < 0 && this.elapsed >= this.nextBlinkAt) {
        this.blinkTimer = 0;
        this.nextBlinkAt = this.elapsed + 2.4 + Math.random() * 1.4;
      }
      if (this.blinkTimer >= 0) {
        this.blinkTimer += dt;
        const blinkDur = 0.14;
        const p = this.blinkTimer / blinkDur;
        const sy = p >= 1 ? 1 : Math.max(0.08, Math.abs(Math.cos(p * Math.PI)));
        if (p >= 1) this.blinkTimer = -1;
        for (const rig of this.eyeRigs) {
          rig.leftEye.scale.y = sy;
          rig.rightEye.scale.y = sy;
        }
      }

      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.envRT?.dispose();
    this.renderer.dispose();
  }
}
