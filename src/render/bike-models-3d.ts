import * as THREE from 'three';
import type { BikeColor } from '../core/types.ts';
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

export interface BuiltBikeModels {
  models: Record<BikeColor, THREE.Group>;
}

function addTwinRearShocks(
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
    const swing = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.056, Math.abs(botZ - topZ) + 0.36), mats.gunmetalMat);
    swing.position.set(side * (halfX - 0.025), botY + 0.01, (botZ + topZ) * 0.5 + 0.14);
    swing.castShadow = true;
    g.add(swing);
  }
}

function addAngularTwinLeds(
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

/**
 * Builds 6 sculpted, showroom-grade 3D motorcycle models using smooth lofted cross-sections,
 * LatheGeometry tires, Y-spoke/wire wheels, cross-drilled rotors, swept exhausts & coil shocks.
 * Ground = Y=0, Front = +Z, Rear = -Z.
 */
export function buildAllBikeModels(mats: BikeModelMaterials): BuiltBikeModels {
  // 1. YELLOW: Aero Glide 160 (Sculpted Modern Maxi-Scooter)
  const airBlade = new THREE.Group();
  airBlade.add(makeDetailedWheel({ zPos: 0.84, outerR: 0.34, width: 0.145, style: 'yspoke', hasDisc: true }, mats));
  airBlade.add(makeDetailedWheel({ zPos: -0.78, outerR: 0.33, width: 0.165, style: 'yspoke', hasDisc: true }, mats));
  airBlade.add(makeFrontFender(0.84, 0.34, 0.155, mats.paintMat));
  airBlade.add(makeCockpit(0.84, 0.34, 1.24, 0.44, 0.9, mats));

  // Swept wide aerodynamic rear body panels tapering organically forward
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
  // Sculpted matte-black center spine & floorboard grip pad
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
  // Curved flared front V-apron (sculpted wide cheeks narrowing down toward fender)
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
  // Gloss black center nose intake accent + sharp silver side boomerangs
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
  // Contoured stepped two-tier touring saddle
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
  // Cast aluminum rear grab rail
  const abGrab = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.022, 10, 22, Math.PI * 1.15),
    mats.gunmetalMat
  );
  abGrab.rotation.x = Math.PI / 2 - 0.16;
  abGrab.rotation.z = Math.PI * 0.92;
  abGrab.position.set(0, 0.89, -0.88);
  airBlade.add(abGrab);

  // Seamless steering head cowl & tinted windscreen visor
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
    new THREE.CylinderGeometry(0.16, 0.22, 0.34, 22, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
    mats.glassDarkMat
  );
  abWind.position.set(0, 1.32, 0.58);
  abWind.rotation.x = -0.58;
  abWind.material.side = THREE.DoubleSide;
  airBlade.add(abWind);
  addAngularTwinLeds(airBlade, 0.81, 0.82, 0.11, mats, 0.22);

  // Sculpted tail brake light + plate
  const abTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.06), mats.taillightMat);
  abTail.position.set(0, 0.79, -0.95);
  airBlade.add(abTail);
  airBlade.add(makeTailPlate(-0.96, 0.74, mats));
  // Lower scooter CVT cover & twin coil shocks
  const cvt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.48), mats.gunmetalMat);
  cvt.position.set(-0.145, 0.34, -0.54);
  cvt.castShadow = true;
  airBlade.add(cvt);
  addTwinRearShocks(airBlade, -0.68, 0.68, -0.78, 0.34, 0.15, mats.goldForkMat, mats);
  airBlade.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.08, 0.34, 0.02), new THREE.Vector3(0.22, 0.31, -0.26), new THREE.Vector3(0.24, 0.36, -0.44)],
      -0.66,
      0.44,
      0.245,
      mats,
      { isCarbon: false, pitch: 0.26, radius: 0.072 }
    )
  );
  airBlade.add(makeSideStand(0.32, -0.06, mats));

  // 2. BLUE: Metro Cub 99 (Classic Heritage Underbone — Chrome Spokes, Pearl Leg Shields, Brown Pleated Saddle)
  const dream = new THREE.Group();
  dream.add(makeDetailedWheel({ zPos: 0.84, outerR: 0.36, width: 0.11, style: 'wire', hasDisc: true }, mats));
  dream.add(makeDetailedWheel({ zPos: -0.78, outerR: 0.36, width: 0.12, style: 'wire', hasDisc: false }, mats));
  dream.add(makeFrontFender(0.84, 0.36, 0.135, mats.paintMat));
  dream.add(makeCockpit(0.84, 0.36, 1.24, 0.46, 0.88, mats, { hasDash: false }));

  // Sculpted pressed-steel step-through underbone monocoque + steering neck collar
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
      mats.paintMat,
      30,
      24
    )
  );
  // Iconic swept pearl-cream front leg shield apron hugging the neck frame (NO floating side wings!)
  const legApron = makeLoftedShell(
    [
      { z: 0.24, yBot: 0.48, yTop: 0.64, halfW: 0.135, exp: 2.2 },
      { z: 0.35, yBot: 0.50, yTop: 0.88, halfW: 0.205, exp: 2.35, waist: -0.14 },
      { z: 0.46, yBot: 0.58, yTop: 1.00, halfW: 0.195, exp: 2.4 },
      { z: 0.56, yBot: 0.76, yTop: 0.96, halfW: 0.11, exp: 2.2 },
    ],
    mats.creamMat,
    22,
    24
  );
  dream.add(legApron);
  // Subtle chrome front crest badge strip down the center of the pearl apron
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.04), mats.paintMat);
  crest.position.set(0, 0.88, 0.565);
  crest.rotation.x = -0.34;
  dream.add(crest);
  // Exposed horizontal air-cooled Cub engine + finned cylinder + chrome kickstarter
  dream.add(makeEngineAndStand(0.42, 0.04, mats));
  addTwinRearShocks(dream, -0.66, 0.74, -0.78, 0.36, 0.14, mats.chromeMat, mats);
  // Classic pleated cognac-brown leather solo/dual saddle + chrome grab rack
  dream.add(
    makeLoftedShell(
      [
        { z: -0.74, yBot: 0.78, yTop: 0.92, halfW: 0.155, exp: 2.1 },
        { z: -0.36, yBot: 0.78, yTop: 0.93, halfW: 0.165, exp: 2.1 },
        { z: -0.12, yBot: 0.76, yTop: 0.89, halfW: 0.115, exp: 2.0 },
      ],
      mats.seatBrownMat,
      20,
      22
    )
  );
  // Chrome tubular luggage rack behind seat
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.26), mats.chromeMat);
  rackBase.position.set(0, 0.85, -0.88);
  dream.add(rackBase);
  const rackLoop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 10, 22, Math.PI), mats.chromeMat);
  rackLoop.rotation.x = Math.PI / 2;
  rackLoop.rotation.z = Math.PI;
  rackLoop.position.set(0, 0.86, -0.98);
  dream.add(rackLoop);

  // Sculpted handlebar cowl + proud classic round chrome projector headlight + amber blinkers
  dream.add(
    makeLoftedShell(
      [
        { z: 0.36, yBot: 1.13, yTop: 1.30, halfW: 0.14, exp: 2.1 },
        { z: 0.48, yBot: 1.12, yTop: 1.32, halfW: 0.20, exp: 2.1 },
        { z: 0.56, yBot: 1.15, yTop: 1.29, halfW: 0.125, exp: 2.0 },
      ],
      mats.paintMat,
      14,
      20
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
      -0.68,
      0.38,
      0.205,
      mats,
      { isChrome: true, pitch: 0.10, radius: 0.058 }
    )
  );
  dream.add(makeSideStand(0.32, -0.06, mats));

  // 3. RED: Exciter 155 (Aggressive Sport Underbone)
  const exciter = new THREE.Group();
  exciter.add(makeDetailedWheel({ zPos: 0.86, outerR: 0.35, width: 0.135, style: 'cast5', hasDisc: true, rimAccent: true }, mats));
  exciter.add(makeDetailedWheel({ zPos: -0.80, outerR: 0.35, width: 0.175, style: 'cast5', hasDisc: true, rimAccent: true }, mats));
  exciter.add(makeFrontFender(0.86, 0.35, 0.15, mats.paintMat));
  exciter.add(makeCockpit(0.86, 0.35, 1.28, 0.44, 0.9, mats));

  exciter.add(
    makeLoftedShell(
      [
        { z: -1.08, yBot: 0.86, yTop: 0.99, halfW: 0.08, exp: 2.6 },
        { z: -0.72, yBot: 0.68, yTop: 0.94, halfW: 0.165, exp: 2.5, waist: -0.16 },
        { z: -0.32, yBot: 0.56, yTop: 0.84, halfW: 0.16, exp: 2.4 },
        { z: 0.04, yBot: 0.56, yTop: 0.78, halfW: 0.125, exp: 2.4 },
        { z: 0.38, yBot: 0.58, yTop: 0.96, halfW: 0.195, exp: 2.6, waist: -0.15 },
        { z: 0.70, yBot: 0.70, yTop: 0.96, halfW: 0.165, exp: 2.7 },
        { z: 0.86, yBot: 0.80, yTop: 0.89, halfW: 0.065, exp: 2.3 },
      ],
      mats.paintMat,
      34,
      26
    )
  );
  // Sharp carbon side vents & rear tail undertray
  for (const side of [-1, 1]) {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.32), mats.carbonMat);
    scoop.position.set(side * 0.185, 0.76, 0.36);
    scoop.rotation.x = -0.34;
    scoop.rotation.y = side * -0.18;
    exciter.add(scoop);
  }
  exciter.add(makeEngineAndStand(0.45, 0.02, mats));
  // Monoshock central red coil spring visible in rear triangle
  exciter.add(
    makeCoilRearShock(new THREE.Vector3(0, 0.68, -0.38), new THREE.Vector3(0, 0.38, -0.58), mats.trellisRedMat, mats)
  );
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
      mats.seatBlackMat,
      20,
      20
    )
  );
  exciter.add(
    makeLoftedShell(
      [
        { z: 0.36, yBot: 1.15, yTop: 1.31, halfW: 0.125, exp: 2.8 },
        { z: 0.50, yBot: 1.14, yTop: 1.32, halfW: 0.148, exp: 3.0 },
        { z: 0.61, yBot: 1.18, yTop: 1.28, halfW: 0.105, exp: 2.7 },
      ],
      mats.paintMat,
      14,
      18
    )
  );
  addAngularTwinLeds(exciter, 0.86, 0.78, 0.095, mats, 0.30);
  const exHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.04), mats.headlightLedMat);
  exHead.position.set(0, 1.24, 0.61);
  exciter.add(exHead);
  exciter.add(makeTailPlate(-1.02, 0.86, mats));
  exciter.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.08, 0.38, 0.16), new THREE.Vector3(0.22, 0.28, -0.18), new THREE.Vector3(0.23, 0.36, -0.48)],
      -0.72,
      0.48,
      0.225,
      mats,
      { pitch: 0.34, radius: 0.068 }
    )
  );
  exciter.add(makeSideStand(0.32, -0.05, mats));

  // 4. GREEN: Apex ZX-10 (Full-Fairing Track Superbike — USD Gold Forks, Dual Discs, Sculpted Tank, Carbon Can)
  const ninja = new THREE.Group();
  ninja.add(makeDetailedWheel({ zPos: 0.9, outerR: 0.36, width: 0.15, style: 'yspoke', hasDisc: true, hasDualDisc: true, rimAccent: true }, mats));
  ninja.add(makeDetailedWheel({ zPos: -0.84, outerR: 0.36, width: 0.21, style: 'yspoke', hasDisc: true, rimAccent: true }, mats));
  ninja.add(makeFrontFender(0.9, 0.36, 0.165, mats.carbonMat));
  ninja.add(makeCockpit(0.9, 0.36, 1.13, 0.46, 0.82, mats, { isUSDGold: true, isClipOn: true }));

  // Sculpted full aerodynamic fairing -> wide knee-sculpted fuel tank -> razor supersport tail
  ninja.add(
    makeLoftedShell(
      [
        { z: -1.08, yBot: 0.90, yTop: 1.03, halfW: 0.068, exp: 3.0 },
        { z: -0.74, yBot: 0.80, yTop: 0.97, halfW: 0.135, exp: 2.8 },
        { z: -0.34, yBot: 0.64, yTop: 0.88, halfW: 0.155, exp: 2.6 },
        { z: 0.04, yBot: 0.48, yTop: 1.13, halfW: 0.23, exp: 2.4, waist: -0.18 },
        { z: 0.38, yBot: 0.42, yTop: 1.09, halfW: 0.24, exp: 2.8, waist: -0.12 },
        { z: 0.68, yBot: 0.56, yTop: 1.06, halfW: 0.205, exp: 3.0 },
        { z: 0.90, yBot: 0.78, yTop: 0.95, halfW: 0.108, exp: 2.8 },
      ],
      mats.paintMat,
      36,
      28
    )
  );
  // Dark side fairing radiator vent louvers for crisp Kawasaki supersport depth
  for (const side of [-1, 1]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.36), mats.matteBlackMat);
    vent.position.set(side * 0.225, 0.68, 0.36);
    vent.rotation.x = -0.22;
    vent.rotation.y = side * -0.06;
    ninja.add(vent);
  }
  // Lower carbon belly pan + aero winglets
  ninja.add(
    makeLoftedShell(
      [
        { z: -0.26, yBot: 0.32, yTop: 0.50, halfW: 0.16, exp: 2.8 },
        { z: 0.18, yBot: 0.30, yTop: 0.52, halfW: 0.21, exp: 2.8 },
        { z: 0.56, yBot: 0.38, yTop: 0.62, halfW: 0.185, exp: 2.8 },
      ],
      mats.carbonMat,
      18,
      20
    )
  );
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.19), mats.carbonMat);
    wing.position.set(side * 0.235, 0.78, 0.64);
    wing.rotation.set(0.2, side * -0.28, side * 0.26);
    ninja.add(wing);
  }
  ninja.add(
    makeLoftedShell(
      [
        { z: -0.68, yBot: 0.85, yTop: 0.94, halfW: 0.12, exp: 2.1 },
        { z: -0.22, yBot: 0.80, yTop: 0.91, halfW: 0.155, exp: 2.1 },
        { z: -0.04, yBot: 0.81, yTop: 0.93, halfW: 0.12, exp: 2.1 },
      ],
      mats.seatBlackMat,
      16,
      18
    )
  );
  // Clear aerodynamic bubble windscreen tucked into nose cowl
  const ninjaScreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.215, 0.34, 24, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    mats.glassDarkMat
  );
  ninjaScreen.position.set(0, 1.11, 0.67);
  ninjaScreen.rotation.x = -0.78;
  ninjaScreen.material.side = THREE.DoubleSide;
  ninja.add(ninjaScreen);
  addAngularTwinLeds(ninja, 0.88, 0.86, 0.095, mats, 0.28);
  const ninjaSwing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.072, 0.62), mats.gunmetalMat);
  ninjaSwing.position.set(0, 0.36, -0.54);
  ninja.add(ninjaSwing);
  ninja.add(makeTailPlate(-1.02, 0.92, mats));
  ninja.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.1, 0.32, 0.32), new THREE.Vector3(0.22, 0.27, -0.14), new THREE.Vector3(0.25, 0.34, -0.44)],
      -0.74,
      0.50,
      0.25,
      mats,
      { isCarbon: true, pitch: 0.42, radius: 0.074 }
    )
  );
  ninja.add(makeSideStand(0.32, -0.06, mats));

  // 5. ORANGE: Torino Cafe (Neo-Retro Cafe Racer — Trellis Frame, V-Twin, Teardrop Tank, Twin Chrome Cans)
  const cafe = new THREE.Group();
  cafe.add(makeDetailedWheel({ zPos: 0.88, outerR: 0.36, width: 0.14, style: 'wire', hasDisc: true, hasDualDisc: true }, mats));
  cafe.add(makeDetailedWheel({ zPos: -0.82, outerR: 0.36, width: 0.18, style: 'wire', hasDisc: true }, mats));
  cafe.add(makeFrontFender(0.88, 0.36, 0.155, mats.brushedAluMat));
  cafe.add(makeCockpit(0.88, 0.36, 1.15, 0.46, 0.84, mats, { isClipOn: true }));

  // Sculpted exposed V-Twin engine + cooling cylinders + silver crankcases
  cafe.add(makeEngineAndStand(0.50, -0.02, mats));
  for (const tilt of [-0.42, 0.42]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.32, 16), mats.gunmetalMat);
    cyl.position.set(0, 0.68, tilt * 0.36);
    cyl.rotation.x = tilt;
    cyl.castShadow = true;
    cafe.add(cyl);
    const valveCap = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.04, 16), mats.brushedAluMat);
    valveCap.position.set(0, 0.83, tilt * 0.50);
    valveCap.rotation.x = tilt;
    cafe.add(valveCap);
  }
  // Signature red tubular trellis chassis
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.11, 0.96, 0.38),
      new THREE.Vector3(side * 0.155, 0.72, 0.04),
      new THREE.Vector3(side * 0.14, 0.83, -0.58),
      new THREE.Vector3(side * 0.125, 0.94, -0.18),
      new THREE.Vector3(side * 0.11, 0.96, 0.38),
    ]);
    cafe.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.022, 10, false), mats.trellisRedMat));
  }
  // Classic teardrop sculpted cafe fuel tank
  cafe.add(
    makeLoftedShell(
      [
        { z: -0.22, yBot: 0.84, yTop: 0.98, halfW: 0.13, exp: 2.0 },
        { z: 0.04, yBot: 0.83, yTop: 1.15, halfW: 0.215, exp: 2.0, waist: -0.12 },
        { z: 0.32, yBot: 0.85, yTop: 1.14, halfW: 0.225, exp: 2.05 },
        { z: 0.48, yBot: 0.89, yTop: 1.03, halfW: 0.115, exp: 2.0 },
      ],
      mats.paintMat,
      26,
      26
    )
  );
  // Stitched brown leather cafe saddle + sculpted rear tail hump cowl
  cafe.add(
    makeLoftedShell(
      [
        { z: -0.64, yBot: 0.82, yTop: 0.94, halfW: 0.155, exp: 2.2 },
        { z: -0.36, yBot: 0.81, yTop: 0.93, halfW: 0.16, exp: 2.1 },
        { z: -0.16, yBot: 0.82, yTop: 0.95, halfW: 0.13, exp: 2.0 },
      ],
      mats.seatBrownMat,
      18,
      20
    )
  );
  cafe.add(
    makeLoftedShell(
      [
        { z: -0.96, yBot: 0.82, yTop: 0.93, halfW: 0.10, exp: 2.0 },
        { z: -0.78, yBot: 0.81, yTop: 1.08, halfW: 0.165, exp: 2.0 },
        { z: -0.60, yBot: 0.82, yTop: 0.95, halfW: 0.155, exp: 2.1 },
      ],
      mats.paintMat,
      18,
      22
    )
  );
  cafe.add(makeRoundHeadlight(1.04, 0.70, 0.135, mats));
  addTwinRearShocks(cafe, -0.62, 0.78, -0.82, 0.36, 0.16, mats.goldForkMat, mats);
  cafe.add(makeTailPlate(-0.96, 0.84, mats));
  for (const side of [-1, 1]) {
    cafe.add(
      makeSweptExhaust(
        [new THREE.Vector3(side * 0.08, 0.56, 0.22), new THREE.Vector3(side * 0.22, 0.34, -0.12), new THREE.Vector3(side * 0.25, 0.36, -0.44)],
        -0.68,
        0.44,
        side * 0.255,
        mats,
        { isChrome: true, pitch: 0.2, radius: 0.058 }
      )
    );
  }
  cafe.add(makeSideStand(0.32, -0.06, mats));

  // 6. PURPLE: Bella Cargo (Italian Monocoque Classic Scooter + Curvy Rear Pods + Cream Delivery Trunk)
  const vespa = new THREE.Group();
  vespa.add(makeDetailedWheel({ zPos: 0.76, outerR: 0.33, width: 0.14, style: 'cast5', hasDisc: true }, mats));
  vespa.add(makeDetailedWheel({ zPos: -0.74, outerR: 0.33, width: 0.145, style: 'cast5', hasDisc: false }, mats));
  vespa.add(makeFrontFender(0.76, 0.33, 0.175, mats.paintMat));
  vespa.add(makeCockpit(0.76, 0.33, 1.32, 0.42, 0.88, mats, { hideForks: true, hasDash: false }));

  // Classic pressed-steel front leg shield + step-through floorboard
  vespa.add(
    makeLoftedShell(
      [
        { z: 0.24, yBot: 0.35, yTop: 0.44, halfW: 0.22, exp: 3.0 },
        { z: 0.44, yBot: 0.42, yTop: 1.06, halfW: 0.255, exp: 2.3 },
        { z: 0.62, yBot: 0.56, yTop: 1.02, halfW: 0.215, exp: 2.2 },
        { z: 0.70, yBot: 0.70, yTop: 0.90, halfW: 0.12, exp: 2.0 },
      ],
      mats.paintMat,
      24,
      24
    )
  );
  // Iconic bulbous Italian rear monocoque cowls (two plump sweeping side pods!)
  vespa.add(
    makeLoftedShell(
      [
        { z: -0.96, yBot: 0.48, yTop: 0.78, halfW: 0.16, exp: 2.0 },
        { z: -0.68, yBot: 0.36, yTop: 0.86, halfW: 0.295, exp: 2.0 },
        { z: -0.34, yBot: 0.35, yTop: 0.84, halfW: 0.265, exp: 2.0 },
        { z: -0.02, yBot: 0.35, yTop: 0.45, halfW: 0.22, exp: 2.8 },
        { z: 0.28, yBot: 0.35, yTop: 0.44, halfW: 0.22, exp: 2.9 },
      ],
      mats.paintMat,
      28,
      26
    )
  );
  // Cream step-through mat + chrome leg-shield trim
  const floorMat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.54), mats.creamMat);
  floorMat.position.set(0, 0.435, 0.12);
  vespa.add(floorMat);
  const horncast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.36, 16), mats.chromeMat);
  horncast.position.set(0, 0.78, 0.67);
  horncast.rotation.x = -0.38;
  vespa.add(horncast);
  // Single-sided trailing-link front strut
  const vFork = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.64, 14), mats.brushedAluMat);
  vFork.position.set(0.075, 0.62, 0.65);
  vFork.rotation.x = -0.32;
  vespa.add(vFork);
  // Classic rounded headlight cowl + round glass beam
  vespa.add(
    makeLoftedShell(
      [
        { z: 0.32, yBot: 1.21, yTop: 1.40, halfW: 0.145, exp: 2.0 },
        { z: 0.44, yBot: 1.19, yTop: 1.42, halfW: 0.20, exp: 2.0 },
        { z: 0.54, yBot: 1.22, yTop: 1.38, halfW: 0.14, exp: 2.0 },
      ],
      mats.paintMat,
      14,
      20
    )
  );
  vespa.add(makeRoundHeadlight(1.30, 0.54, 0.105, mats));
  // Contoured cognac-brown leather scooter saddle
  vespa.add(
    makeLoftedShell(
      [
        { z: -0.56, yBot: 0.85, yTop: 0.99, halfW: 0.175, exp: 2.0 },
        { z: -0.28, yBot: 0.84, yTop: 0.98, halfW: 0.18, exp: 2.0 },
        { z: -0.06, yBot: 0.83, yTop: 0.96, halfW: 0.135, exp: 2.0 },
      ],
      mats.seatBrownMat,
      18,
      20
    )
  );
  // Chrome rear rack + sculpted cream/purple delivery trunk
  const cargoRack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.44), mats.chromeMat);
  cargoRack.position.set(0, 0.90, -0.82);
  vespa.add(cargoRack);
  const cargoBody = makeLoftedShell(
    [
      { z: -1.06, yBot: 0.92, yTop: 1.32, halfW: 0.24, exp: 4.2 },
      { z: -0.84, yBot: 0.92, yTop: 1.34, halfW: 0.26, exp: 4.2 },
      { z: -0.60, yBot: 0.92, yTop: 1.32, halfW: 0.24, exp: 4.2 },
    ],
    mats.creamMat,
    12,
    24
  );
  vespa.add(cargoBody);
  const cargoLid = makeLoftedShell(
    [
      { z: -1.08, yBot: 1.31, yTop: 1.40, halfW: 0.255, exp: 3.6 },
      { z: -0.84, yBot: 1.31, yTop: 1.42, halfW: 0.275, exp: 3.6 },
      { z: -0.58, yBot: 1.31, yTop: 1.40, halfW: 0.255, exp: 3.6 },
    ],
    mats.paintMat,
    12,
    24
  );
  vespa.add(cargoLid);
  vespa.add(makeTailPlate(-0.98, 0.72, mats));
  vespa.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.08, 0.30, -0.18), new THREE.Vector3(0.24, 0.28, -0.44)],
      -0.68,
      0.35,
      0.27,
      mats,
      { isChrome: true, pitch: 0.14, radius: 0.056 }
    )
  );
  vespa.add(makeSideStand(0.32, -0.04, mats));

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
