import * as THREE from 'three';
import type { BikeColor } from '../core/types.ts';

export interface BuiltBikeModels {
  models: Record<BikeColor, THREE.Group>;
}

export interface BikeModelMaterials {
  paintMat: THREE.MeshPhysicalMaterial;
  matteBlackMat: THREE.MeshStandardMaterial;
  creamMat: THREE.MeshPhysicalMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  goldForkMat: THREE.MeshStandardMaterial;
  trellisRedMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  seatBlackMat: THREE.MeshStandardMaterial;
  seatBrownMat: THREE.MeshStandardMaterial;
  glassDarkMat: THREE.MeshPhysicalMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
}

function makeRealisticWheel(
  zPos: number,
  radius: number,
  tubeR: number,
  spokes: number,
  mats: BikeModelMaterials,
  hasDisc: boolean,
  isChromeSpoked = false
): THREE.Group {
  const wg = new THREE.Group();
  wg.position.set(0, radius, zPos);

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius - tubeR, tubeR, 24, 44),
    mats.tireMat
  );
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  wg.add(tire);

  const rimR = (radius - tubeR * 1.45);
  const rimMat = isChromeSpoked ? mats.chromeMat : mats.chromeMat;
  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(rimR, tubeR * 0.24, 12, 36),
    mats.matteBlackMat
  );
  innerRim.rotation.y = Math.PI / 2;
  wg.add(innerRim);

  for (let i = 0; i < spokes; i++) {
    const ang = (Math.PI * 2 * i) / spokes;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(
        isChromeSpoked ? 0.008 : 0.013,
        isChromeSpoked ? 0.008 : 0.016,
        rimR * 0.96,
        8
      ),
      rimMat
    );
    spoke.position.set(0, Math.cos(ang) * (rimR * 0.48), Math.sin(ang) * (rimR * 0.48));
    spoke.rotation.x = ang;
    wg.add(spoke);
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.15, radius * 0.15, tubeR * 1.45, 16),
    mats.chromeMat
  );
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);

  if (hasDisc) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(rimR * 0.48, rimR * 0.48, 0.012, 24),
      mats.chromeMat
    );
    disc.rotation.z = Math.PI / 2;
    disc.position.x = tubeR * 0.68;
    wg.add(disc);
  }

  return wg;
}

/**
 * Extrudes a smooth spline side profile where +X in points = +Z (FRONT of bike), +Y = UP.
 */
function makeSmoothSideBody(
  pts: Array<[number, number]>,
  halfWidth: number,
  mat: THREE.Material,
  bevel = 0.02
): THREE.Mesh {
  const vecs = pts.map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.SplineCurve(vecs);
  const sampled = curve.getPoints(48);
  const shape = new THREE.Shape(sampled);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, halfWidth * 2 - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 6,
    curveSegments: 24,
  });
  // Rotate -90 deg around Y so +X -> +Z (FRONT) and +Y -> +Y (UP)
  geo.translate(0, 0, -(halfWidth - bevel));
  geo.rotateY(-Math.PI / 2);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeForkAndHandlebars(
  frontZ: number,
  wheelR: number,
  barY: number,
  barZ: number,
  barW: number,
  mats: BikeModelMaterials,
  isUSDGold = false,
  isClipOn = false,
  hideForks = false
): THREE.Group {
  const g = new THREE.Group();

  // Telescopic forks angled cleanly from steering head down to front axle
  const dx = 0.115;
  const topY = barY - 0.14;
  const dy = topY - wheelR;
  const dz = frontZ - barZ;
  const forkLen = Math.hypot(dy, dz);
  const forkTilt = -Math.atan2(dz, dy);

  if (!hideForks) {
    for (const side of [-1, 1]) {
      const fork = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.025, forkLen, 14),
        isUSDGold ? mats.goldForkMat : mats.chromeMat
      );
      fork.position.set(side * dx, (topY + wheelR) * 0.5, (barZ + frontZ) * 0.5);
      fork.rotation.x = forkTilt;
      fork.castShadow = true;
      g.add(fork);

      const lowerSlider = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.033, forkLen * 0.48, 14),
        mats.matteBlackMat
      );
      lowerSlider.position.set(
        side * dx,
        wheelR + dy * 0.25,
        frontZ - dz * 0.25
      );
      lowerSlider.rotation.x = forkTilt;
      lowerSlider.castShadow = true;
      g.add(lowerSlider);
    }
  }

  // Front mudguard hugging the top of the front wheel
  const mudguardGeo = new THREE.CylinderGeometry(
    wheelR * 1.08,
    wheelR * 1.08,
    0.18,
    24,
    1,
    true,
    -0.8,
    1.6
  );
  mudguardGeo.rotateZ(Math.PI / 2);
  mudguardGeo.rotateX(-Math.PI / 2);
  const mudguard = new THREE.Mesh(mudguardGeo, mats.paintMat);
  mudguard.position.set(0, wheelR, frontZ);
  mudguard.castShadow = true;
  g.add(mudguard);

  // Handlebars, grips, levers & angular mirrors
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, barW, 12),
    mats.matteBlackMat
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, barY, barZ);
  g.add(bar);

  for (const side of [-1, 1]) {
    const gripY = barY - (isClipOn ? 0.035 : 0);
    const gripZ = barZ - (isClipOn ? 0.03 : 0);
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.033, 0.033, 0.18, 12),
      mats.tireMat
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * (barW * 0.46), gripY, gripZ);
    if (isClipOn) grip.rotation.y = -side * 0.24;
    g.add(grip);

    const barEnd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.028, 0.035, 12),
      mats.chromeMat
    );
    barEnd.rotation.z = Math.PI / 2;
    barEnd.position.set(side * (barW * 0.56), gripY, gripZ);
    g.add(barEnd);

    const switchBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.055, 0.065),
      mats.matteBlackMat
    );
    switchBox.position.set(side * (barW * 0.34), gripY, gripZ);
    g.add(switchBox);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.022), mats.chromeMat);
    lever.position.set(side * (barW * 0.42), barY - 0.018, barZ + 0.055);
    g.add(lever);

    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.24, 8),
      mats.chromeMat
    );
    stalk.position.set(side * (barW * 0.34), barY + 0.13, barZ + 0.02);
    stalk.rotation.z = -side * 0.28;
    g.add(stalk);

    const mirror = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 16, 12),
      mats.matteBlackMat
    );
    mirror.scale.set(1.15, 0.62, 0.35);
    mirror.position.set(side * (barW * 0.42), barY + 0.24, barZ + 0.03);
    mirror.rotation.z = side * 0.16;
    g.add(mirror);
  }

  return g;
}

function makeExhaust(
  xPos: number,
  yPos: number,
  zPos: number,
  mats: BikeModelMaterials,
  isChrome = false
): THREE.Group {
  const g = new THREE.Group();
  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.056, 0.58, 18),
    isChrome ? mats.chromeMat : mats.matteBlackMat
  );
  muffler.rotation.x = Math.PI / 2 + 0.24;
  muffler.position.set(xPos, yPos, zPos);
  muffler.castShadow = true;
  g.add(muffler);

  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.066, 0.36, 14, 1, true, -0.8, 1.6),
    mats.chromeMat
  );
  shield.rotation.x = Math.PI / 2 + 0.24;
  shield.rotation.z = xPos >= 0 ? -Math.PI / 2 : Math.PI / 2;
  shield.position.set(xPos, yPos + 0.01, zPos);
  g.add(shield);

  return g;
}

/**
 * Builds 6 smooth, realistic 3D motorcycle models in Three.js.
 * Coordinate convention: +Z = FRONT, -Z = REAR, +Y = UP, ground = Y=0.
 */
export function buildAllBikeModels(
  mats: BikeModelMaterials
): BuiltBikeModels {
  // 1. YELLOW: Aero Glide 160 (Unified Sleek Maxi-Scooter)
  const airBlade = new THREE.Group();
  airBlade.add(makeRealisticWheel(0.84, 0.34, 0.088, 6, mats, true));
  airBlade.add(makeRealisticWheel(-0.78, 0.33, 0.098, 6, mats, false));
  airBlade.add(makeForkAndHandlebars(0.84, 0.34, 1.22, 0.48, 0.92, mats));
  // Unified sculpted scooter bodywork (slimmed width so seat & spine sit flush)
  airBlade.add(
    makeSmoothSideBody(
      [
        [-0.96, 0.76],
        [-0.34, 0.84],
        [-0.08, 0.6],
        [0.34, 0.6],
        [0.56, 1.06],
        [0.8, 0.78],
        [0.64, 0.48],
        [0.34, 0.34],
        [-0.56, 0.36],
        [-0.96, 0.6],
      ],
      0.175,
      mats.paintMat,
      0.02
    )
  );
  // Flush matte-black center tunnel & footboard inside step-through
  airBlade.add(
    makeSmoothSideBody(
      [
        [-0.2, 0.36],
        [0.3, 0.36],
        [0.34, 0.58],
        [0.04, 0.56],
        [-0.18, 0.52],
      ],
      0.16,
      mats.matteBlackMat,
      0.02
    )
  );
  // Stepped two-tone Air Blade seat (sits cleanly on rear fairing)
  airBlade.add(
    makeSmoothSideBody(
      [
        [-0.84, 0.92],
        [-0.34, 0.96],
        [-0.08, 0.84],
        [0.12, 0.84],
        [0.08, 0.76],
        [-0.82, 0.78],
      ],
      0.165,
      mats.seatBlackMat,
      0.035
    )
  );
  // Twin angular LED headlights on front V-nose (+Z)
  for (const side of [-1, 1]) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.08), mats.headlightMat);
    led.position.set(side * 0.11, 0.8, 0.81);
    led.rotation.set(0.24, side * 0.22, side * 0.16);
    airBlade.add(led);
  }
  // Seamless steering neck & handlebar cowl (no gap above apron)
  const abNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.145, 0.28, 16), mats.paintMat);
  abNeck.position.set(0, 1.08, 0.51);
  abNeck.rotation.x = -0.22;
  abNeck.castShadow = true;
  airBlade.add(abNeck);
  const abCowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), mats.paintMat);
  abCowl.scale.set(1.22, 0.58, 1.02);
  abCowl.position.set(0, 1.22, 0.49);
  abCowl.castShadow = true;
  airBlade.add(abCowl);
  const abVisor = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.085, 0.13), mats.glassDarkMat);
  abVisor.position.set(0, 1.29, 0.54);
  abVisor.rotation.x = -0.45;
  airBlade.add(abVisor);
  airBlade.add(makeExhaust(0.25, 0.44, -0.68, mats));

  // 2. BLUE: Metro Cub 99 (Classic Underbone)
  const dream = new THREE.Group();
  dream.add(makeRealisticWheel(0.84, 0.36, 0.062, 14, mats, false, true));
  dream.add(makeRealisticWheel(-0.78, 0.36, 0.066, 14, mats, false, true));
  dream.add(makeForkAndHandlebars(0.84, 0.36, 1.24, 0.48, 0.9, mats));
  dream.add(
    makeSmoothSideBody(
      [
        [-0.96, 0.78],
        [-0.14, 0.78],
        [0.14, 0.58],
        [0.44, 1.06],
        [0.64, 1.02],
        [0.44, 0.54],
        [-0.58, 0.54],
        [-0.94, 0.66],
      ],
      0.13,
      mats.paintMat,
      0.035
    )
  );
  // Swept slim pearl leg shields (yem)
  for (const side of [-1, 1]) {
    const legShield = makeSmoothSideBody(
      [
        [0.24, 0.48],
        [0.46, 1.0],
        [0.56, 0.96],
        [0.38, 0.48],
      ],
      0.028,
      mats.creamMat,
      0.012
    );
    legShield.position.x = side * 0.125;
    legShield.rotation.y = side * 0.18;
    dream.add(legShield);
  }
  // Exposed horizontal Cub engine block, finned cylinder & twin rear shocks
  const dreamEngine = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.38), mats.matteBlackMat);
  dreamEngine.position.set(0, 0.44, -0.02);
  dreamEngine.castShadow = true;
  dream.add(dreamEngine);
  const dreamCrank = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.23, 16), mats.chromeMat);
  dreamCrank.rotation.z = Math.PI / 2;
  dreamCrank.position.set(0, 0.42, -0.08);
  dream.add(dreamCrank);
  for (const side of [-1, 1]) {
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.38, 12), mats.chromeMat);
    shock.position.set(side * 0.135, 0.56, -0.68);
    shock.rotation.x = 0.28;
    dream.add(shock);
    const swing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.54), mats.matteBlackMat);
    swing.position.set(side * 0.11, 0.37, -0.52);
    dream.add(swing);
  }
  dream.add(
    makeSmoothSideBody(
      [
        [-0.82, 0.9],
        [-0.12, 0.88],
        [-0.12, 0.78],
        [-0.82, 0.78],
      ],
      0.15,
      mats.seatBrownMat,
      0.035
    )
  );
  // Tubular chrome luggage rack + taillight
  const rack = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 10, 20, Math.PI), mats.chromeMat);
  rack.rotation.x = Math.PI / 2;
  rack.rotation.z = Math.PI;
  rack.position.set(0, 0.86, -0.92);
  dream.add(rack);
  const dreamTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), mats.taillightMat);
  dreamTail.position.set(0, 0.76, -0.98);
  dream.add(dreamTail);
  // Connected steering neck & sculpted handlebar cowl
  const dreamNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.22, 14), mats.paintMat);
  dreamNeck.position.set(0, 1.1, 0.51);
  dreamNeck.rotation.x = -0.22;
  dream.add(dreamNeck);
  const dreamCowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 16), mats.paintMat);
  dreamCowl.scale.set(1.35, 0.62, 1.05);
  dreamCowl.position.set(0, 1.24, 0.5);
  dreamCowl.castShadow = true;
  dream.add(dreamCowl);
  // Round chrome-bezel headlight + amber turn signals
  const dreamRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 12, 24), mats.chromeMat);
  dreamRing.position.set(0, 1.23, 0.67);
  dream.add(dreamRing);
  const dreamLens = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), mats.headlightMat);
  dreamLens.scale.set(1, 1, 0.42);
  dreamLens.position.set(0, 1.23, 0.66);
  dream.add(dreamLens);
  for (const side of [-1, 1]) {
    const blinker = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.taillightMat);
    blinker.position.set(side * 0.17, 1.22, 0.59);
    dream.add(blinker);
  }
  dream.add(makeExhaust(0.2, 0.36, -0.68, mats, true));

  // 3. RED: Yamaha Exciter 155 (Sport Underbone)
  const exciter = new THREE.Group();
  exciter.add(makeRealisticWheel(0.86, 0.35, 0.082, 5, mats, true));
  exciter.add(makeRealisticWheel(-0.8, 0.35, 0.105, 5, mats, false));
  exciter.add(makeForkAndHandlebars(0.86, 0.35, 1.3, 0.46, 0.92, mats));
  exciter.add(
    makeSmoothSideBody(
      [
        [-1.08, 0.94],
        [-0.36, 0.88],
        [0.04, 0.72],
        [0.42, 1.06],
        [0.78, 0.88],
        [0.56, 0.56],
        [0.18, 0.52],
        [-0.38, 0.56],
        [-1.08, 0.82],
      ],
      0.135,
      mats.paintMat,
      0.035
    )
  );
  // Exposed sport underbone engine block & crankcase
  const exEngine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.44), mats.matteBlackMat);
  exEngine.position.set(0, 0.44, -0.02);
  exEngine.castShadow = true;
  exciter.add(exEngine);
  const exClutch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.25, 16), mats.chromeMat);
  exClutch.rotation.z = Math.PI / 2;
  exClutch.position.set(0, 0.4, -0.06);
  exciter.add(exClutch);
  // Stepped sport seat
  exciter.add(
    makeSmoothSideBody(
      [
        [-0.92, 0.98],
        [-0.36, 0.94],
        [-0.1, 0.84],
        [0.08, 0.84],
        [0.06, 0.75],
        [-0.9, 0.82],
      ],
      0.125,
      mats.seatBlackMat,
      0.03
    )
  );
  // Connected steering neck & handlebar headlight cowl
  const exNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.26, 14), mats.matteBlackMat);
  exNeck.position.set(0, 1.12, 0.48);
  exNeck.rotation.x = -0.22;
  exciter.add(exNeck);
  const exCowl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.2), mats.paintMat);
  exCowl.position.set(0, 1.26, 0.49);
  exCowl.rotation.x = 0.16;
  exCowl.castShadow = true;
  exciter.add(exCowl);
  const exVisor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.12), mats.matteBlackMat);
  exVisor.position.set(0, 1.35, 0.47);
  exVisor.rotation.x = -0.3;
  exciter.add(exVisor);
  for (const side of [-1, 1]) {
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.08), mats.headlightMat);
    drl.position.set(side * 0.09, 0.88, 0.74);
    drl.rotation.set(0.2, side * 0.25, side * 0.28);
    exciter.add(drl);
  }
  const exHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), mats.headlightMat);
  exHead.position.set(0, 1.24, 0.58);
  exHead.rotation.x = 0.16;
  exciter.add(exHead);
  exciter.add(makeExhaust(0.2, 0.46, -0.72, mats));

  // 4. GREEN: Apex ZX-10 (Sleek Full-Fairing Superbike, sealed windscreen & crisp fairing)
  const ninja = new THREE.Group();
  ninja.add(makeRealisticWheel(0.9, 0.36, 0.092, 6, mats, true));
  ninja.add(makeRealisticWheel(-0.84, 0.36, 0.125, 6, mats, true));
  ninja.add(makeForkAndHandlebars(0.9, 0.36, 1.16, 0.48, 0.86, mats, true, true));
  // Exposed sport engine & lower belly pan
  const ninjaEngine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.48), mats.matteBlackMat);
  ninjaEngine.position.set(0, 0.52, 0.02);
  ninjaEngine.castShadow = true;
  ninja.add(ninjaEngine);
  const ninjaClutch = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.26, 16), mats.chromeMat);
  ninjaClutch.rotation.z = Math.PI / 2;
  ninjaClutch.position.set(0, 0.48, -0.02);
  ninja.add(ninjaClutch);
  // Sleek aerodynamic upper fairing + sculpted fuel tank + sharp tail cowl (crisp 0.018 bevel)
  ninja.add(
    makeSmoothSideBody(
      [
        [-1.06, 0.96],
        [-0.54, 0.86],
        [-0.12, 1.04],
        [0.24, 1.1],
        [0.64, 1.08],
        [0.88, 0.86],
        [0.58, 0.56],
        [0.14, 0.58],
        [-0.4, 0.72],
        [-1.06, 0.86],
      ],
      0.125,
      mats.paintMat,
      0.018
    )
  );
  // Flush sport saddle
  ninja.add(
    makeSmoothSideBody(
      [
        [-0.9, 1.0],
        [-0.46, 0.92],
        [-0.14, 0.88],
        [-0.12, 0.8],
        [-0.9, 0.88],
      ],
      0.115,
      mats.seatBlackMat,
      0.015
    )
  );
  // Matte-black cockpit dash sealing the windscreen base to the upper nose fairing
  const ninjaDash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.22), mats.matteBlackMat);
  ninjaDash.position.set(0, 1.06, 0.62);
  ninjaDash.rotation.x = 0.25;
  ninja.add(ninjaDash);
  // Windscreen seated flush INTO the upper nose cowl (no floating gap)
  const windScreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.28, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    mats.glassDarkMat
  );
  windScreen.position.set(0, 1.11, 0.66);
  windScreen.rotation.x = -0.68;
  ninja.add(windScreen);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.08), mats.headlightMat);
    eye.position.set(side * 0.09, 0.91, 0.86);
    eye.rotation.set(0.28, side * 0.22, side * 0.22);
    ninja.add(eye);
  }
  ninja.add(makeExhaust(0.22, 0.44, -0.74, mats));

  // 5. ORANGE: Torino Cafe (Unified Naked Sport / Cafe Racer)
  const cafe = new THREE.Group();
  cafe.add(makeRealisticWheel(0.88, 0.36, 0.098, 12, mats, true, true));
  cafe.add(makeRealisticWheel(-0.82, 0.36, 0.13, 12, mats, true, true));
  cafe.add(makeForkAndHandlebars(0.88, 0.36, 1.18, 0.48, 0.88, mats, false, true));
  // Sculpted V-Twin engine block + silver crankcase + cooling cylinders
  const engineCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.32, 16), mats.matteBlackMat);
  engineCore.rotation.z = Math.PI / 2;
  engineCore.position.set(0, 0.52, -0.02);
  engineCore.castShadow = true;
  cafe.add(engineCore);
  for (const tilt of [-0.36, 0.36]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.28, 12), mats.matteBlackMat);
    cyl.position.set(0, 0.68, tilt * 0.34);
    cyl.rotation.x = tilt;
    cyl.castShadow = true;
    cafe.add(cyl);
  }
  const cafeClutch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 16), mats.chromeMat);
  cafeClutch.rotation.z = Math.PI / 2;
  cafeClutch.position.set(0, 0.5, -0.04);
  cafe.add(cafeClutch);
  // Closed tubular trellis frame connecting steering head to rear subframe
  for (const side of [-1, 1]) {
    const trellisCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.11, 0.96, 0.38),
      new THREE.Vector3(side * 0.14, 0.72, 0.04),
      new THREE.Vector3(side * 0.13, 0.82, -0.58),
      new THREE.Vector3(side * 0.12, 0.92, -0.18),
      new THREE.Vector3(side * 0.11, 0.96, 0.38),
    ]);
    cafe.add(new THREE.Mesh(new THREE.TubeGeometry(trellisCurve, 28, 0.022, 10, false), mats.trellisRedMat));
  }
  // Unified cafe fuel tank
  cafe.add(
    makeSmoothSideBody(
      [
        [-0.16, 0.84],
        [-0.06, 1.12],
        [0.34, 1.1],
        [0.42, 0.88],
        [-0.14, 0.82],
      ],
      0.16,
      mats.paintMat,
      0.02
    )
  );
  // Seamless brown cafe saddle + rear tail cowl
  cafe.add(
    makeSmoothSideBody(
      [
        [-0.64, 0.92],
        [-0.14, 0.9],
        [-0.14, 0.8],
        [-0.64, 0.8],
      ],
      0.14,
      mats.seatBrownMat,
      0.018
    )
  );
  cafe.add(
    makeSmoothSideBody(
      [
        [-0.96, 0.92],
        [-0.76, 1.06],
        [-0.6, 0.92],
        [-0.96, 0.8],
      ],
      0.15,
      mats.paintMat,
      0.02
    )
  );
  const cafeRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 14, 28), mats.chromeMat);
  cafeRing.position.set(0, 1.04, 0.72);
  cafe.add(cafeRing);
  const cafeLens = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), mats.headlightMat);
  cafeLens.scale.set(1, 1, 0.4);
  cafeLens.position.set(0, 1.04, 0.71);
  cafe.add(cafeLens);
  cafe.add(makeExhaust(0.24, 0.42, -0.68, mats, true));
  cafe.add(makeExhaust(-0.24, 0.42, -0.68, mats, true));

  // 6. PURPLE: Bella Cargo (Unified Classic Scooter + Rear Rack Delivery Box)
  const vespa = new THREE.Group();
  vespa.add(makeRealisticWheel(0.76, 0.34, 0.095, 5, mats, false));
  vespa.add(makeRealisticWheel(-0.74, 0.34, 0.095, 5, mats, false));
  vespa.add(makeForkAndHandlebars(0.76, 0.34, 1.32, 0.44, 0.92, mats, false, false, true));
  // Unified sculpted Vespa monocoque body (front leg shield -> floorboard -> rear fender)
  vespa.add(
    makeSmoothSideBody(
      [
        [-0.94, 0.74],
        [-0.54, 0.92],
        [-0.14, 0.82],
        [0.06, 0.44],
        [0.36, 0.44],
        [0.54, 1.08],
        [0.68, 0.98],
        [0.54, 0.48],
        [0.32, 0.34],
        [-0.58, 0.36],
        [-0.94, 0.6],
      ],
      0.195,
      mats.paintMat,
      0.022
    )
  );
  // Cream step-through floorboard mat flush with body
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.045, 0.56), mats.creamMat);
  deck.position.set(0, 0.41, 0.08);
  vespa.add(deck);
  // Connected steering neck & round Vespa headlight cowl
  const vespaNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 16), mats.paintMat);
  vespaNeck.position.set(0, 1.18, 0.46);
  vespaNeck.rotation.x = -0.2;
  vespa.add(vespaNeck);
  const vespaCowl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 18), mats.paintMat);
  vespaCowl.scale.set(1.25, 0.7, 0.85);
  vespaCowl.position.set(0, 1.33, 0.44);
  vespaCowl.castShadow = true;
  vespa.add(vespaCowl);
  // Forward-positioned leather saddle (clear of rear cargo box)
  const vespaSeat = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 10, 18), mats.seatBrownMat);
  vespaSeat.rotation.x = Math.PI / 2;
  vespaSeat.scale.set(1.1, 1.0, 0.58);
  vespaSeat.position.set(0, 0.98, -0.32);
  vespa.add(vespaSeat);
  // Round chrome-bezel headlight on front apron
  const vespaRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 14, 24), mats.chromeMat);
  vespaRing.position.set(0, 0.86, 0.69);
  vespa.add(vespaRing);
  const vespaLens = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), mats.headlightMat);
  vespaLens.scale.set(1, 1, 0.4);
  vespaLens.position.set(0, 0.86, 0.68);
  vespa.add(vespaLens);
  // Chrome cargo carrier rack supporting the delivery box cleanly above the rear cowl
  const cargoRack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.46), mats.chromeMat);
  cargoRack.position.set(0, 0.94, -0.82);
  vespa.add(cargoRack);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.46), mats.creamMat);
  box.position.set(0, 1.15, -0.84);
  box.castShadow = true;
  vespa.add(box);
  const boxLid = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.075, 0.5), mats.paintMat);
  boxLid.position.set(0, 1.36, -0.84);
  vespa.add(boxLid);
  vespa.add(makeExhaust(0.28, 0.39, -0.7, mats, true));

  return {
    models: {
      blue: dream,
      red: exciter,
      green: ninja,
      yellow: airBlade,
      purple: vespa,
      orange: cafe,
    },
  };
}
