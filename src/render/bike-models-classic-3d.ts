import * as THREE from 'three';
import {
  type BikeModelMaterials,
  makeCockpit,
  makeCoilRearShock,
  makeDetailedWheel,
  makeEngineAndStand,
  makeFrontFender,
  makeLoftedShell,
  makeRoundHeadlight,
  makeSideStand,
  makeSweptExhaust,
  makeTailPlate,
} from './bike-geometry-3d.ts';

export function addTwinRearShocks(
  g: THREE.Group,
  topZ: number,
  topY: number,
  botZ: number,
  botY: number,
  halfX: number,
  springMat: THREE.Material,
  mats: BikeModelMaterials
): void {
  for (const side of [-1, 1]) {
    g.add(
      makeCoilRearShock(
        new THREE.Vector3(side * halfX, topY, topZ),
        new THREE.Vector3(side * (halfX + 0.01), botY, botZ),
        springMat,
        mats
      )
    );
    const swing = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.056, Math.abs(botZ - topZ) + 0.36),
      mats.gunmetalMat
    );
    swing.position.set(side * (halfX - 0.025), botY + 0.01, (botZ + topZ) * 0.5 + 0.14);
    swing.castShadow = true;
    g.add(swing);
  }
}

export function addAngularTwinLeds(
  g: THREE.Group,
  y: number,
  z: number,
  xSpread: number,
  mats: BikeModelMaterials,
  tilt = 0.24
): void {
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.068, 0.08), mats.matteBlackMat);
    housing.position.set(side * xSpread, y, z - 0.012);
    housing.rotation.set(0.18, side * 0.28, side * tilt);
    g.add(housing);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.016, 0.03), mats.drlMat);
    drl.position.set(side * (xSpread + 0.004), y + 0.022, z + 0.026);
    drl.rotation.set(0.18, side * 0.28, side * (tilt + 0.06));
    g.add(drl);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.038, 0.03), mats.headlightLedMat);
    beam.position.set(side * (xSpread - 0.002), y - 0.008, z + 0.022);
    beam.rotation.set(0.18, side * 0.28, side * tilt);
    g.add(beam);

    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.065, 0.02), mats.glassClearMat);
    cover.position.set(side * xSpread, y, z + 0.035);
    cover.rotation.set(0.18, side * 0.28, side * tilt);
    g.add(cover);
  }
}

/** Builds Yellow (Aero Glide 160), Blue (Metro Cub 99), and Red (Exciter 155). */
export function buildClassicModels(mats: BikeModelMaterials): {
  yellow: THREE.Group;
  blue: THREE.Group;
  red: THREE.Group;
} {
  // 1. YELLOW: Aero Glide 160 (Sculpted Modern Maxi-Scooter)
  const airBlade = new THREE.Group();
  airBlade.add(makeDetailedWheel({ zPos: 0.84, outerR: 0.34, width: 0.145, style: 'yspoke', hasDisc: true }, mats));
  airBlade.add(makeDetailedWheel({ zPos: -0.78, outerR: 0.33, width: 0.165, style: 'yspoke', hasDisc: true }, mats));
  airBlade.add(makeFrontFender(0.84, 0.34, 0.155, mats.paintMat));
  airBlade.add(makeCockpit(0.84, 0.34, 1.24, 0.44, 0.9, mats));

  airBlade.add(
    makeLoftedShell(
      [
        { z: -0.96, yBot: 0.62, yTop: 0.82, halfW: 0.13, exp: 2.5 },
        { z: -0.68, yBot: 0.46, yTop: 0.86, halfW: 0.235, exp: 2.3, waist: -0.14 },
        { z: -0.32, yBot: 0.36, yTop: 0.78, halfW: 0.22, exp: 2.3, waist: -0.1 },
        { z: -0.02, yBot: 0.33, yTop: 0.59, halfW: 0.165, exp: 2.5 },
        { z: 0.28, yBot: 0.33, yTop: 0.56, halfW: 0.16, exp: 2.6 },
      ],
      mats.paintMat,
      30,
      26
    )
  );
  airBlade.add(
    makeLoftedShell(
      [
        { z: -0.18, yBot: 0.35, yTop: 0.54, halfW: 0.125, exp: 3.1 },
        { z: 0.12, yBot: 0.35, yTop: 0.56, halfW: 0.12, exp: 3.1 },
        { z: 0.34, yBot: 0.36, yTop: 0.61, halfW: 0.135, exp: 3.0 },
      ],
      mats.matteBlackMat,
      16,
      20
    )
  );
  airBlade.add(
    makeLoftedShell(
      [
        { z: 0.28, yBot: 0.42, yTop: 0.82, halfW: 0.16, exp: 2.4 },
        { z: 0.48, yBot: 0.48, yTop: 1.07, halfW: 0.235, exp: 2.4, waist: -0.12 },
        { z: 0.72, yBot: 0.56, yTop: 0.94, halfW: 0.195, exp: 2.6 },
        { z: 0.86, yBot: 0.68, yTop: 0.82, halfW: 0.085, exp: 2.2 },
      ],
      mats.paintMat,
      24,
      24
    )
  );
  airBlade.add(
    makeLoftedShell(
      [
        { z: 0.54, yBot: 0.88, yTop: 1.08, halfW: 0.095, exp: 2.8 },
        { z: 0.76, yBot: 0.74, yTop: 0.92, halfW: 0.085, exp: 2.6 },
      ],
      mats.carbonMat,
      12,
      16
    )
  );
  for (const side of [-1, 1]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.048, 0.48), mats.brushedAluMat);
    trim.position.set(side * 0.215, 0.68, -0.44);
    trim.rotation.x = 0.22;
    trim.rotation.y = side * -0.06;
    airBlade.add(trim);
  }
  airBlade.add(
    makeLoftedShell(
      [
        { z: -0.86, yBot: 0.77, yTop: 0.95, halfW: 0.165, exp: 2.3 },
        { z: -0.42, yBot: 0.76, yTop: 0.97, halfW: 0.195, exp: 2.2 },
        { z: -0.14, yBot: 0.71, yTop: 0.85, halfW: 0.165, exp: 2.2 },
        { z: 0.16, yBot: 0.67, yTop: 0.82, halfW: 0.125, exp: 2.1 },
      ],
      mats.seatBlackMat,
      24,
      22
    )
  );
  const abGrab = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.022, 10, 22, Math.PI * 1.15),
    mats.gunmetalMat
  );
  abGrab.rotation.x = Math.PI / 2 - 0.16;
  abGrab.rotation.z = Math.PI * 0.92;
  abGrab.position.set(0, 0.89, -0.88);
  airBlade.add(abGrab);
  // Widened painted neck shroud filling recess behind windscreen
  airBlade.add(
    makeLoftedShell(
      [
        { z: 0.36, yBot: 0.90, yTop: 1.12, halfW: 0.145, exp: 2.3 },
        { z: 0.48, yBot: 0.90, yTop: 1.14, halfW: 0.165, exp: 2.3 },
        { z: 0.57, yBot: 0.92, yTop: 1.10, halfW: 0.135, exp: 2.2 },
      ],
      mats.paintMat,
      12,
      18
    )
  );
  airBlade.add(
    makeLoftedShell(
      [
        { z: 0.36, yBot: 1.09, yTop: 1.29, halfW: 0.155, exp: 2.2 },
        { z: 0.48, yBot: 1.05, yTop: 1.32, halfW: 0.21, exp: 2.3 },
        { z: 0.58, yBot: 1.08, yTop: 1.24, halfW: 0.16, exp: 2.2 },
      ],
      mats.paintMat,
      14,
      20
    )
  );
  const abWind = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.205, 0.28, 22, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
    mats.glassDarkMat
  );
  abWind.position.set(0, 1.29, 0.56);
  abWind.rotation.x = -0.78;
  abWind.material.side = THREE.DoubleSide;
  airBlade.add(abWind);
  addAngularTwinLeds(airBlade, 0.80, 0.835, 0.115, mats, 0.28);
  const abGrille = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.024), mats.matteBlackMat);
  abGrille.position.set(0, 0.875, 0.828);
  abGrille.rotation.x = 0.22;
  airBlade.add(abGrille);
  const abTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.06), mats.taillightMat);
  abTail.position.set(0, 0.79, -0.95);
  airBlade.add(abTail);
  airBlade.add(makeTailPlate(-0.96, 0.74, mats));
  const cvt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.48), mats.gunmetalMat);
  cvt.position.set(-0.145, 0.34, -0.54);
  cvt.castShadow = true;
  airBlade.add(cvt);
  addTwinRearShocks(airBlade, -0.68, 0.68, -0.78, 0.34, 0.15, mats.goldForkMat, mats);
  airBlade.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.08, 0.34, 0.02), new THREE.Vector3(0.22, 0.31, -0.26), new THREE.Vector3(0.24, 0.36, -0.44)],
      -0.66, 0.44, 0.245, mats, { isCarbon: false, pitch: 0.26, radius: 0.072 }
    )
  );
  airBlade.add(makeSideStand(0.32, -0.06, mats));

  // 2. BLUE: Metro Cub 99 (Classic Heritage Underbone)
  const dream = new THREE.Group();
  dream.add(makeDetailedWheel({ zPos: 0.84, outerR: 0.36, width: 0.11, style: 'wire', hasDisc: true }, mats));
  dream.add(makeDetailedWheel({ zPos: -0.78, outerR: 0.36, width: 0.12, style: 'wire', hasDisc: false }, mats));
  dream.add(makeFrontFender(0.84, 0.36, 0.135, mats.paintMat));
  dream.add(makeCockpit(0.84, 0.36, 1.24, 0.46, 0.88, mats, { hasDash: false }));
  dream.add(
    makeLoftedShell(
      [
        { z: -0.98, yBot: 0.64, yTop: 0.84, halfW: 0.11, exp: 2.3 },
        { z: -0.64, yBot: 0.56, yTop: 0.84, halfW: 0.145, exp: 2.2 },
        { z: -0.24, yBot: 0.52, yTop: 0.78, halfW: 0.125, exp: 2.1 },
        { z: 0.08, yBot: 0.50, yTop: 0.64, halfW: 0.095, exp: 2.2 },
        { z: 0.36, yBot: 0.66, yTop: 0.94, halfW: 0.105, exp: 2.2 },
        { z: 0.50, yBot: 0.88, yTop: 1.15, halfW: 0.105, exp: 2.1 },
      ],
      mats.paintMat, 30, 24
    )
  );
  dream.add(
    makeLoftedShell(
      [
        { z: 0.24, yBot: 0.48, yTop: 0.64, halfW: 0.135, exp: 2.2 },
        { z: 0.35, yBot: 0.50, yTop: 0.88, halfW: 0.20, exp: 2.2, waist: -0.14 },
        { z: 0.46, yBot: 0.58, yTop: 1.00, halfW: 0.188, exp: 2.15 },
        { z: 0.53, yBot: 0.68, yTop: 0.98, halfW: 0.145, exp: 2.1 },
        { z: 0.57, yBot: 0.78, yTop: 0.95, halfW: 0.105, exp: 2.1 },
      ],
      mats.creamMat, 24, 24
    )
  );
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.04), mats.paintMat);
  crest.position.set(0, 0.88, 0.565);
  crest.rotation.x = -0.34;
  dream.add(crest);
  dream.add(makeEngineAndStand(0.42, 0.04, mats));
  addTwinRearShocks(dream, -0.66, 0.74, -0.78, 0.36, 0.14, mats.chromeMat, mats);
  dream.add(
    makeLoftedShell(
      [
        { z: -0.74, yBot: 0.78, yTop: 0.92, halfW: 0.155, exp: 2.1 },
        { z: -0.36, yBot: 0.78, yTop: 0.93, halfW: 0.165, exp: 2.1 },
        { z: -0.12, yBot: 0.76, yTop: 0.89, halfW: 0.115, exp: 2.0 },
      ],
      mats.seatBrownMat, 20, 22
    )
  );
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.26), mats.chromeMat);
  rackBase.position.set(0, 0.85, -0.88);
  dream.add(rackBase);
  const rackLoop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 10, 22, Math.PI), mats.chromeMat);
  rackLoop.rotation.x = Math.PI / 2;
  rackLoop.rotation.z = Math.PI;
  rackLoop.position.set(0, 0.86, -0.98);
  dream.add(rackLoop);
  dream.add(
    makeLoftedShell(
      [
        { z: 0.36, yBot: 1.13, yTop: 1.30, halfW: 0.14, exp: 2.1 },
        { z: 0.48, yBot: 1.12, yTop: 1.32, halfW: 0.20, exp: 2.1 },
        { z: 0.56, yBot: 1.15, yTop: 1.29, halfW: 0.125, exp: 2.0 },
      ],
      mats.paintMat, 14, 20
    )
  );
  dream.add(makeRoundHeadlight(1.22, 0.59, 0.105, mats));
  for (const side of [-1, 1]) {
    const blinker = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.amberMat);
    blinker.position.set(side * 0.18, 1.22, 0.56);
    dream.add(blinker);
  }
  const dreamTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.06), mats.taillightMat);
  dreamTail.position.set(0, 0.76, -0.98);
  dream.add(dreamTail);
  dream.add(makeTailPlate(-0.98, 0.72, mats));
  dream.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.07, 0.35, 0.18), new THREE.Vector3(0.18, 0.29, -0.14), new THREE.Vector3(0.205, 0.34, -0.45)],
      -0.68, 0.38, 0.205, mats, { isChrome: true, pitch: 0.10, radius: 0.058 }
    )
  );
  dream.add(makeSideStand(0.32, -0.06, mats));

  // 3. RED: Exciter 155 (Aggressive Sport Underbone — lowered cowl, solid neck & swept legshield fairings)
  const exciter = new THREE.Group();
  exciter.add(makeDetailedWheel({ zPos: 0.86, outerR: 0.35, width: 0.135, style: 'cast5', hasDisc: true, rimAccent: true }, mats));
  exciter.add(makeDetailedWheel({ zPos: -0.80, outerR: 0.35, width: 0.175, style: 'cast5', hasDisc: true, rimAccent: true }, mats));
  exciter.add(makeFrontFender(0.86, 0.35, 0.15, mats.paintMat));
  exciter.add(makeCockpit(0.86, 0.35, 1.15, 0.44, 0.9, mats));
  exciter.add(
    makeLoftedShell(
      [
        { z: -1.08, yBot: 0.86, yTop: 0.99, halfW: 0.08, exp: 2.6 },
        { z: -0.72, yBot: 0.68, yTop: 0.94, halfW: 0.165, exp: 2.5, waist: -0.16 },
        { z: -0.32, yBot: 0.56, yTop: 0.84, halfW: 0.16, exp: 2.4 },
        { z: 0.06, yBot: 0.44, yTop: 0.78, halfW: 0.155, exp: 2.4 },
        { z: 0.36, yBot: 0.46, yTop: 0.98, halfW: 0.215, exp: 2.6, waist: -0.16 },
        { z: 0.60, yBot: 0.56, yTop: 0.99, halfW: 0.20, exp: 2.8, waist: -0.12 },
        { z: 0.80, yBot: 0.68, yTop: 0.90, halfW: 0.13, exp: 3.0 },
        { z: 0.92, yBot: 0.75, yTop: 0.83, halfW: 0.056, exp: 3.0 },
      ],
      mats.paintMat, 36, 28
    )
  );
  // Solid sculpted neck/triple-clamp shroud bridging front apron cleanly into lowered handlebar mask
  exciter.add(
    makeLoftedShell(
      [
        { z: 0.34, yBot: 0.84, yTop: 1.09, halfW: 0.135, exp: 2.5 },
        { z: 0.46, yBot: 0.82, yTop: 1.11, halfW: 0.155, exp: 2.6 },
        { z: 0.58, yBot: 0.86, yTop: 1.08, halfW: 0.122, exp: 2.5 },
      ],
      mats.paintMat, 14, 20
    )
  );
  // Dark inner-shield backing & lower belly pan closing the hollow gap behind the front wheel
  exciter.add(
    makeLoftedShell(
      [
        { z: 0.20, yBot: 0.40, yTop: 0.64, halfW: 0.14, exp: 2.5 },
        { z: 0.40, yBot: 0.48, yTop: 1.02, halfW: 0.145, exp: 2.6 },
        { z: 0.54, yBot: 0.56, yTop: 0.98, halfW: 0.125, exp: 2.5 },
      ],
      mats.matteBlackMat, 14, 18
    )
  );
  exciter.add(
    makeLoftedShell(
      [
        { z: -0.22, yBot: 0.34, yTop: 0.48, halfW: 0.13, exp: 2.6 },
        { z: 0.16, yBot: 0.33, yTop: 0.48, halfW: 0.165, exp: 2.6 },
        { z: 0.48, yBot: 0.39, yTop: 0.56, halfW: 0.15, exp: 2.6 },
      ],
      mats.gunmetalMat, 14, 18
    )
  );
  for (const side of [-1, 1]) {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.15, 0.34), mats.carbonMat);
    scoop.position.set(side * 0.205, 0.72, 0.38);
    scoop.rotation.x = -0.34;
    scoop.rotation.y = side * -0.14;
    exciter.add(scoop);
  }
  const exEngine = makeEngineAndStand(0.45, 0.02, mats);
  exEngine.scale.set(1.06, 1.08, 1.06);
  exciter.add(exEngine);
  exciter.add(makeCoilRearShock(new THREE.Vector3(0, 0.68, -0.38), new THREE.Vector3(0, 0.38, -0.58), mats.trellisRedMat, mats));
  const exSwing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.56), mats.gunmetalMat);
  exSwing.position.set(0, 0.35, -0.52);
  exciter.add(exSwing);
  exciter.add(
    makeLoftedShell(
      [
        { z: -0.92, yBot: 0.86, yTop: 1.00, halfW: 0.125, exp: 2.2 },
        { z: -0.44, yBot: 0.80, yTop: 0.96, halfW: 0.145, exp: 2.2 },
        { z: -0.06, yBot: 0.74, yTop: 0.87, halfW: 0.12, exp: 2.1 },
      ],
      mats.seatBlackMat, 20, 20
    )
  );
  exciter.add(
    makeLoftedShell(
      [
        { z: 0.36, yBot: 1.02, yTop: 1.19, halfW: 0.125, exp: 2.8 },
        { z: 0.50, yBot: 1.01, yTop: 1.21, halfW: 0.152, exp: 3.0 },
        { z: 0.61, yBot: 1.05, yTop: 1.17, halfW: 0.108, exp: 2.7 },
      ],
      mats.paintMat, 14, 18
    )
  );
  addAngularTwinLeds(exciter, 0.79, 0.835, 0.095, mats, 0.34);
  const exHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.068, 0.04), mats.headlightLedMat);
  exHead.position.set(0, 1.12, 0.61);
  exciter.add(exHead);
  exciter.add(makeTailPlate(-1.02, 0.86, mats));
  exciter.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.08, 0.38, 0.16), new THREE.Vector3(0.22, 0.28, -0.18), new THREE.Vector3(0.23, 0.36, -0.48)],
      -0.72, 0.48, 0.225, mats, { pitch: 0.34, radius: 0.068 }
    )
  );
  exciter.add(makeSideStand(0.32, -0.05, mats));

  return { yellow: airBlade, blue: dream, red: exciter };
}
