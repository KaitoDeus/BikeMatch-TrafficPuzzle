import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BikeColor } from '../core/types.ts';
import { createBikeProceduralTextures, type BikeProceduralTextures } from './bike-textures-3d.ts';
import { buildAllBikeModels } from './bike-models-3d.ts';
import { loadOptionalBikeGlb } from './bike-gltf-loader.ts';

// Rich automotive metallic lacquer colors calibrated under ACESFilmicToneMapping
const PAINT_HEX: Record<BikeColor, number> = {
  blue: 0x1d4ed8,
  red: 0xb91c1c,
  green: 0x059669,
  yellow: 0xd99606,
  purple: 0x5b21b6,
  orange: 0xc2410c,
};

const BASE_SHOWCASE_YAW = -0.66;

/**
 * Interactive Showroom 3D Stage (`#home-3d-canvas`) using Three.js r187 PBR + RoomEnvironment.
 * Renders sculpted 3D motorcycles standing directly on the portrait Vietnam city terrace
 * via transparent ShadowMaterial + tight dual-tire contact AO (no opaque plastic disc!).
 * Supports smooth drag-to-rotate 360° with angular inertia and subtle idle sway.
 */
export class HomeBike3DStage {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();
  private resizeObserver: ResizeObserver | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private textures: BikeProceduralTextures;

  private rootGroup = new THREE.Group();
  private chassisGroup = new THREE.Group();
  private shadowCatcher!: THREE.Mesh;
  private paintMat: THREE.MeshPhysicalMaterial;
  private modelGroups: Record<BikeColor, THREE.Group> = {} as Record<BikeColor, THREE.Group>;

  private rafId = 0;
  private paused = false;
  private started = false;
  private elapsed = 0;

  // Interactive 360° orbit state with gentle momentum & showcase sway
  private activeColor: BikeColor = 'blue';
  private userYawOffset = 0;
  private yawVelocity = 0;
  private switchSpin = 0;
  private switchPop = 1;

  private dragging = false;
  private activePointerId = -1;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private dragMoved = false;
  private wasDraggedRecently = false;
  private idleSinceDrag = 10;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.timer.connect(document);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 1.05;
    pmrem.dispose();

    // Slightly low heroic automotive 3/4 camera so tires land cleanly on the portrait terrace apron
    this.camera = new THREE.PerspectiveCamera(32, 360 / 640, 0.1, 40);
    this.camera.position.set(0.0, 1.18, 4.95);
    this.camera.lookAt(0, 0.86, 0);

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createBikeProceduralTextures(maxAniso);

    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: PAINT_HEX.blue,
      roughness: 0.18,
      metalness: 0.46,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      bumpMap: this.textures.paintFlakeBump,
      bumpScale: 0.002,
      envMapIntensity: 1.55,
    });

    this.setupLights();
    this.setupGroundShadows();
    this.buildMotorbikes();
    this.bindPointerDrag();
    this.refreshSize();

    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(canvas.parentElement);
    }
  }

  private handleResize = (): void => {
    this.refreshSize();
  };

  private setupLights(): void {
    // Cool sunlit morning sky fill + warm stone bounce ground fill
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x9ca3af, 0.95);
    this.scene.add(hemi);

    // Warm morning key sunlight slightly higher & front-overhead so tire shadow blends softly instead of throwing a sharp sideways blade
    const sun = new THREE.DirectionalLight(0xfff5db, 2.85);
    sun.position.set(1.8, 9.2, 4.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5.5;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 18;
    sun.shadow.camera.left = -2.2;
    sun.shadow.camera.right = 2.2;
    sun.shadow.camera.top = 2.2;
    sun.shadow.camera.bottom = -2.2;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.018;
    this.scene.add(sun);

    // Crisp sky-blue rim backlight outlining fairings, mirrors & chrome spokes
    const rim = new THREE.DirectionalLight(0x93c5fd, 1.55);
    rim.position.set(-4.2, 2.6, -4.0);
    this.scene.add(rim);

    // Soft warm low fill from camera-left to sculpt tires, crankcase & under-fairing shadows
    const fill = new THREE.DirectionalLight(0xfef3c7, 0.72);
    fill.position.set(-3.2, 1.2, 3.6);
    this.scene.add(fill);
  }

  private setupGroundShadows(): void {
    // Soft outdoor morning shadow catcher — synced to rootGroup.y so tires touch shadow flush
    this.shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.ShadowMaterial({ opacity: 0.34, color: 0x0b1220 })
    );
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.position.set(0, 0.0, 0);
    this.shadowCatcher.receiveShadow = true;
    this.scene.add(this.shadowCatcher);

    // Grounded soft ambient-occlusion pool directly beneath chassis (rotates with bike)
    const chassisShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 2.48),
      new THREE.MeshBasicMaterial({
        map: this.textures.chassisAo,
        transparent: true,
        opacity: 0.80,
        depthWrite: false,
      })
    );
    chassisShadow.rotation.x = -Math.PI / 2;
    chassisShadow.position.set(0, 0.003, 0);
    this.rootGroup.add(chassisShadow);

    // Crisp dual-tire contact AO ellipses grounding both tires flush onto the terrace pavers
    for (const tz of [0.84, -0.78]) {
      const tireShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 0.68),
        new THREE.MeshBasicMaterial({
          map: this.textures.tireAo,
          transparent: true,
          opacity: 0.90,
          depthWrite: false,
        })
      );
      tireShadow.rotation.x = -Math.PI / 2;
      tireShadow.position.set(0, 0.005, tz);
      this.rootGroup.add(tireShadow);
    }
  }

  private buildMotorbikes(): void {
    const t = this.textures;
    const built = buildAllBikeModels({
      paintMat: this.paintMat,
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
    });

    this.modelGroups = built.models;
    for (const [key, grp] of Object.entries(this.modelGroups)) {
      grp.visible = key === this.activeColor;
      this.chassisGroup.add(grp);
    }
    this.trySwapGlbModel(this.activeColor);

    this.rootGroup.add(this.chassisGroup);
    this.rootGroup.rotation.y = BASE_SHOWCASE_YAW;
    this.rootGroup.scale.setScalar(0.84);
    this.rootGroup.position.set(0, 0.22, 0);
    this.scene.add(this.rootGroup);
  }

  private bindPointerDrag(): void {
    this.canvas.style.cursor = 'grab';
    this.canvas.style.touchAction = 'pan-y';

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.dragging = true;
    this.activePointerId = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.dragMoved = false;
    this.yawVelocity = 0;
    this.idleSinceDrag = 0;
    this.canvas.style.cursor = 'grabbing';
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 6) {
      this.dragMoved = true;
    }
    this.userYawOffset += dx * 0.011;
    this.yawVelocity = dx * 0.011 * 28;
    this.idleSinceDrag = 0;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    this.dragging = false;
    this.activePointerId = -1;
    this.wasDraggedRecently = this.dragMoved;
    this.canvas.style.cursor = 'grab';
  };

  /** Returns true if the preceding gesture dragged to orbit the 3D bike (suppresses Journey click). */
  consumeWasDragged(): boolean {
    const val = this.wasDraggedRecently;
    this.wasDraggedRecently = false;
    return val;
  }

  private glbRequested = new Set<BikeColor>();

  private trySwapGlbModel(color: BikeColor): void {
    if (this.glbRequested.has(color)) return;
    this.glbRequested.add(color);
    void loadOptionalBikeGlb(color).then((glbGroup) => {
      if (!glbGroup) return;
      const prev = this.modelGroups[color];
      if (prev) this.chassisGroup.remove(prev);
      glbGroup.visible = this.activeColor === color;
      this.modelGroups[color] = glbGroup;
      this.chassisGroup.add(glbGroup);
    });
  }

  setBikeSpec(color: BikeColor, _isCargo: boolean): void {
    const changed = color !== this.activeColor;
    this.activeColor = color;
    this.paintMat.color.setHex(PAINT_HEX[color]);
    for (const [key, grp] of Object.entries(this.modelGroups)) {
      grp.visible = key === color;
    }
    this.trySwapGlbModel(color);
    if (changed) {
      this.switchSpin = 0.42;
      this.switchPop = 0.88;
    }
  }

  refreshSize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent?.getBoundingClientRect();
    const w = Math.max(220, Math.floor(rect?.width ?? 360));
    const h = Math.max(220, Math.floor(rect?.height ?? 640));
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Frame the bike clearly above the Equipped + Daily dock with crisp contact shadow on the terrace
    const camZ = aspect < 0.56 ? 6.65 : aspect < 0.68 ? 6.55 : 6.4;
    const camY = aspect < 0.56 ? 1.54 : 1.56;
    this.camera.position.set(0, camY, camZ);
    this.camera.lookAt(0, 0.36, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    // Seat tires squarely in the open center band with strong dual-tire contact AO shadow
    const s = aspect < 0.56 ? 0.54 : aspect < 0.68 ? 0.55 : 0.54;
    const baseY = aspect < 0.56 ? 0.22 : 0.24;
    this.rootGroup.scale.setScalar(s);
    this.rootGroup.position.y = baseY;
    this.shadowCatcher.position.y = baseY;
  }

  private loop = (): void => {
    if (this.paused) return;
    this.timer.update();
    const dt = Math.min(0.05, Math.max(this.timer.getDelta(), 0));
    this.elapsed += dt;

    if (!this.dragging) {
      this.idleSinceDrag += dt;
      // Apply smooth angular inertia decay
      this.userYawOffset += this.yawVelocity * dt;
      this.yawVelocity *= Math.pow(0.06, dt);
      if (Math.abs(this.yawVelocity) < 0.002) this.yawVelocity = 0;

      // Gently return toward front-3/4 showcase sway after idle pause
      if (this.idleSinceDrag > 2.6) {
        const diff = Math.atan2(Math.sin(this.userYawOffset), Math.cos(this.userYawOffset));
        this.userYawOffset -= diff * Math.min(1, dt * 1.4);
      }
    }

    this.switchSpin *= Math.pow(0.008, dt);
    this.switchPop += (1 - this.switchPop) * Math.min(1, dt * 10);

    // Subtle alive breathing yaw sway so clearcoat highlights glint naturally across sculpted body
    const sway = Math.sin(this.elapsed * 0.72) * 0.16;
    this.rootGroup.rotation.y = BASE_SHOWCASE_YAW + this.userYawOffset + this.switchSpin + sway;

    // Gentle idle engine suspension pulse
    const bounce = Math.sin(this.elapsed * 3.0);
    this.chassisGroup.position.y = Math.max(0, bounce) * 0.008;
    this.chassisGroup.scale.setScalar(this.switchPop);
    this.chassisGroup.scale.y = this.switchPop * (1 + bounce * 0.003);

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  };

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    } else if (this.started) {
      this.timer.update();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  start(): void {
    this.started = true;
    this.timer.update();
    if (!this.paused) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.resizeObserver?.disconnect();
    this.timer.dispose();
    this.textures.dispose();
    this.envRT?.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
    this.renderer.dispose();
  }
}
