import * as THREE from 'three';
import {
  type BikeModelMaterials,
  makeCockpit,
  makeDetailedWheel,
  makeEngineAndStand,
  makeFrontFender,
  makeLoftedShell,
  makeRoundHeadlight,
  makeSideStand,
  makeSweptExhaust,
  makeTailPlate,
} from './bike-geometry-3d.ts';
import { addAngularTwinLeds, addTwinRearShocks } from './bike-models-classic-3d.ts';

/** Builds Green (Apex ZX-10), Orange (Torino Cafe), and Purple (Bella Cargo). */
export function buildSportModels(mats: BikeModelMaterials): {
  green: THREE.Group;
  orange: THREE.Group;
  purple: THREE.Group;
} {
  // 4. GREEN: Apex ZX-10 (Full-Fairing Track Superbike)
  const ninja = new THREE.Group();
  ninja.add(makeDetailedWheel({ zPos: 0.9, outerR: 0.36, width: 0.15, style: 'yspoke', hasDisc: true, hasDualDisc: true, rimAccent: true }, mats));
  ninja.add(makeDetailedWheel({ zPos: -0.84, outerR: 0.36, width: 0.21, style: 'yspoke', hasDisc: true, rimAccent: true }, mats));
  ninja.add(makeFrontFender(0.9, 0.36, 0.165, mats.carbonMat));
  ninja.add(makeCockpit(0.9, 0.36, 1.13, 0.46, 0.82, mats, { isUSDGold: true, isClipOn: true }));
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
      mats.paintMat, 36, 28
    )
  );
  for (const side of [-1, 1]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.36), mats.matteBlackMat);
    vent.position.set(side * 0.225, 0.68, 0.36);
    vent.rotation.x = -0.22;
    vent.rotation.y = side * -0.06;
    ninja.add(vent);
  }
  ninja.add(
    makeLoftedShell(
      [
        { z: -0.26, yBot: 0.32, yTop: 0.50, halfW: 0.16, exp: 2.8 },
        { z: 0.18, yBot: 0.30, yTop: 0.52, halfW: 0.21, exp: 2.8 },
        { z: 0.56, yBot: 0.38, yTop: 0.62, halfW: 0.185, exp: 2.8 },
      ],
      mats.carbonMat, 18, 20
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
      mats.seatBlackMat, 16, 18
    )
  );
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
      -0.74, 0.50, 0.25, mats, { isCarbon: true, pitch: 0.42, radius: 0.074 }
    )
  );
  ninja.add(makeSideStand(0.32, -0.06, mats));

  // 5. ORANGE: Torino Cafe (Neo-Retro Cafe Racer)
  const cafe = new THREE.Group();
  cafe.add(makeDetailedWheel({ zPos: 0.88, outerR: 0.36, width: 0.14, style: 'wire', hasDisc: true, hasDualDisc: true }, mats));
  cafe.add(makeDetailedWheel({ zPos: -0.82, outerR: 0.36, width: 0.18, style: 'wire', hasDisc: true }, mats));
  cafe.add(makeFrontFender(0.88, 0.36, 0.155, mats.brushedAluMat));
  cafe.add(makeCockpit(0.88, 0.36, 1.15, 0.46, 0.84, mats, { isClipOn: true }));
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
  cafe.add(
    makeLoftedShell(
      [
        { z: -0.22, yBot: 0.84, yTop: 0.98, halfW: 0.13, exp: 2.0 },
        { z: 0.04, yBot: 0.83, yTop: 1.15, halfW: 0.215, exp: 2.0, waist: -0.12 },
        { z: 0.32, yBot: 0.85, yTop: 1.14, halfW: 0.225, exp: 2.05 },
        { z: 0.48, yBot: 0.89, yTop: 1.03, halfW: 0.115, exp: 2.0 },
      ],
      mats.paintMat, 26, 26
    )
  );
  cafe.add(
    makeLoftedShell(
      [
        { z: -0.64, yBot: 0.82, yTop: 0.94, halfW: 0.155, exp: 2.2 },
        { z: -0.36, yBot: 0.81, yTop: 0.93, halfW: 0.16, exp: 2.1 },
        { z: -0.16, yBot: 0.82, yTop: 0.95, halfW: 0.13, exp: 2.0 },
      ],
      mats.seatBrownMat, 18, 20
    )
  );
  cafe.add(
    makeLoftedShell(
      [
        { z: -0.96, yBot: 0.82, yTop: 0.93, halfW: 0.10, exp: 2.0 },
        { z: -0.78, yBot: 0.81, yTop: 1.08, halfW: 0.165, exp: 2.0 },
        { z: -0.60, yBot: 0.82, yTop: 0.95, halfW: 0.155, exp: 2.1 },
      ],
      mats.paintMat, 18, 22
    )
  );
  cafe.add(makeRoundHeadlight(1.04, 0.70, 0.135, mats));
  addTwinRearShocks(cafe, -0.62, 0.78, -0.82, 0.36, 0.16, mats.goldForkMat, mats);
  cafe.add(makeTailPlate(-0.96, 0.84, mats));
  for (const side of [-1, 1]) {
    cafe.add(
      makeSweptExhaust(
        [new THREE.Vector3(side * 0.08, 0.56, 0.22), new THREE.Vector3(side * 0.22, 0.34, -0.12), new THREE.Vector3(side * 0.25, 0.36, -0.44)],
        -0.68, 0.44, side * 0.255, mats, { isChrome: true, pitch: 0.2, radius: 0.058 }
      )
    );
  }
  cafe.add(makeSideStand(0.32, -0.06, mats));

  // 6. PURPLE: Bella Cargo (Italian Monocoque Classic Scooter)
  const vespa = new THREE.Group();
  vespa.add(makeDetailedWheel({ zPos: 0.76, outerR: 0.33, width: 0.14, style: 'cast5', hasDisc: true }, mats));
  vespa.add(makeDetailedWheel({ zPos: -0.74, outerR: 0.33, width: 0.145, style: 'cast5', hasDisc: false }, mats));
  vespa.add(makeFrontFender(0.76, 0.33, 0.175, mats.paintMat));
  vespa.add(makeCockpit(0.76, 0.33, 1.32, 0.42, 0.88, mats, { hideForks: true, hasDash: false }));
  vespa.add(
    makeLoftedShell(
      [
        { z: 0.24, yBot: 0.35, yTop: 0.44, halfW: 0.22, exp: 3.0 },
        { z: 0.44, yBot: 0.42, yTop: 1.06, halfW: 0.255, exp: 2.3 },
        { z: 0.62, yBot: 0.56, yTop: 1.02, halfW: 0.215, exp: 2.2 },
        { z: 0.70, yBot: 0.70, yTop: 0.90, halfW: 0.12, exp: 2.0 },
      ],
      mats.paintMat, 24, 24
    )
  );
  vespa.add(
    makeLoftedShell(
      [
        { z: -0.96, yBot: 0.48, yTop: 0.78, halfW: 0.16, exp: 2.0 },
        { z: -0.68, yBot: 0.36, yTop: 0.86, halfW: 0.295, exp: 2.0 },
        { z: -0.34, yBot: 0.35, yTop: 0.84, halfW: 0.265, exp: 2.0 },
        { z: -0.02, yBot: 0.35, yTop: 0.45, halfW: 0.22, exp: 2.8 },
        { z: 0.28, yBot: 0.35, yTop: 0.44, halfW: 0.22, exp: 2.9 },
      ],
      mats.paintMat, 28, 26
    )
  );
  const floorMat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.54), mats.creamMat);
  floorMat.position.set(0, 0.435, 0.12);
  vespa.add(floorMat);
  const horncast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.36, 16), mats.chromeMat);
  horncast.position.set(0, 0.78, 0.67);
  horncast.rotation.x = -0.38;
  vespa.add(horncast);
  const vFork = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.64, 14), mats.brushedAluMat);
  vFork.position.set(0.075, 0.62, 0.65);
  vFork.rotation.x = -0.32;
  vespa.add(vFork);
  vespa.add(
    makeLoftedShell(
      [
        { z: 0.32, yBot: 1.21, yTop: 1.40, halfW: 0.145, exp: 2.0 },
        { z: 0.44, yBot: 1.19, yTop: 1.42, halfW: 0.20, exp: 2.0 },
        { z: 0.54, yBot: 1.22, yTop: 1.38, halfW: 0.14, exp: 2.0 },
      ],
      mats.paintMat, 14, 20
    )
  );
  vespa.add(makeRoundHeadlight(1.30, 0.54, 0.105, mats));
  vespa.add(
    makeLoftedShell(
      [
        { z: -0.56, yBot: 0.85, yTop: 0.99, halfW: 0.175, exp: 2.0 },
        { z: -0.28, yBot: 0.84, yTop: 0.98, halfW: 0.18, exp: 2.0 },
        { z: -0.06, yBot: 0.83, yTop: 0.96, halfW: 0.135, exp: 2.0 },
      ],
      mats.seatBrownMat, 18, 20
    )
  );
  const cargoRack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.44), mats.chromeMat);
  cargoRack.position.set(0, 0.90, -0.82);
  vespa.add(cargoRack);
  vespa.add(
    makeLoftedShell(
      [
        { z: -1.06, yBot: 0.92, yTop: 1.32, halfW: 0.24, exp: 4.2 },
        { z: -0.84, yBot: 0.92, yTop: 1.34, halfW: 0.26, exp: 4.2 },
        { z: -0.60, yBot: 0.92, yTop: 1.32, halfW: 0.24, exp: 4.2 },
      ],
      mats.creamMat, 12, 24
    )
  );
  vespa.add(
    makeLoftedShell(
      [
        { z: -1.08, yBot: 1.31, yTop: 1.40, halfW: 0.255, exp: 3.6 },
        { z: -0.84, yBot: 1.31, yTop: 1.42, halfW: 0.275, exp: 3.6 },
        { z: -0.58, yBot: 1.31, yTop: 1.40, halfW: 0.255, exp: 3.6 },
      ],
      mats.paintMat, 12, 24
    )
  );
  vespa.add(makeTailPlate(-0.98, 0.72, mats));
  vespa.add(
    makeSweptExhaust(
      [new THREE.Vector3(0.08, 0.30, -0.18), new THREE.Vector3(0.24, 0.28, -0.44)],
      -0.68, 0.35, 0.27, mats, { isChrome: true, pitch: 0.14, radius: 0.056 }
    )
  );
  vespa.add(makeSideStand(0.32, -0.04, mats));

  return { green: ninja, orange: cafe, purple: vespa };
}
