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
  makeStrut,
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
        { z: 0.92, yBot: 0.77, yTop: 0.95, halfW: 0.112, exp: 3.1 },
        { z: 0.99, yBot: 0.81, yTop: 0.90, halfW: 0.068, exp: 3.2 },
      ],
      mats.paintMat, 38, 28
    )
  );
  // Flush contoured aerodynamic side-gill intake louvers (replaces flat black side box)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.26 - i * 0.04), mats.gunmetalMat);
      gill.position.set(side * (0.214 - i * 0.004), 0.71 - i * 0.062, 0.34 - i * 0.02);
      gill.rotation.x = -0.32;
      gill.rotation.y = side * -0.09;
      gill.rotation.z = side * 0.12;
      ninja.add(gill);
    }
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.30), mats.matteBlackMat);
    accent.position.set(side * 0.219, 0.76, 0.38);
    accent.rotation.x = -0.32;
    accent.rotation.y = side * -0.08;
    ninja.add(accent);
  }
  const ramAir = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.036, 0.03), mats.matteBlackMat);
  ramAir.position.set(0, 0.835, 0.97);
  ninja.add(ramAir);
  // Clean satin gunmetal belly chin pan (avoids UV-aliased carbon cross-hatching)
  ninja.add(
    makeLoftedShell(
      [
        { z: -0.30, yBot: 0.32, yTop: 0.48, halfW: 0.145, exp: 2.6 },
        { z: 0.18, yBot: 0.30, yTop: 0.50, halfW: 0.20, exp: 2.6 },
        { z: 0.58, yBot: 0.37, yTop: 0.60, halfW: 0.175, exp: 2.8 },
        { z: 0.72, yBot: 0.48, yTop: 0.62, halfW: 0.125, exp: 2.6 },
      ],
      mats.gunmetalMat, 20, 22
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
    new THREE.CylinderGeometry(0.145, 0.21, 0.32, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    mats.glassDarkMat
  );
  ninjaScreen.position.set(0, 1.11, 0.68);
  ninjaScreen.rotation.x = -0.84;
  ninjaScreen.material.side = THREE.DoubleSide;
  ninja.add(ninjaScreen);
  addAngularTwinLeds(ninja, 0.875, 0.915, 0.095, mats, 0.34);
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
  const cafeEngine = makeEngineAndStand(0.50, -0.02, mats);
  cafeEngine.scale.set(1.12, 1.16, 1.12);
  cafeEngine.position.set(0, -0.04, 0.01);
  cafe.add(cafeEngine);
  for (const tilt of [-0.42, 0.42]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.122, 0.34, 16), mats.gunmetalMat);
    cyl.position.set(0, 0.70, tilt * 0.36);
    cyl.rotation.x = tilt;
    cyl.castShadow = true;
    cafe.add(cyl);
    const valveCap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.04, 16), mats.brushedAluMat);
    valveCap.position.set(0, 0.85, tilt * 0.50);
    valveCap.rotation.x = tilt;
    cafe.add(valveCap);
  }
  // Solid dark steering head tube & twin headlight bracket stays
  const cafeHeadTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.24, 14), mats.gunmetalMat);
  cafeHeadTube.position.set(0, 0.99, 0.48);
  cafeHeadTube.rotation.x = -0.49;
  cafe.add(cafeHeadTube);
  for (const side of [-1, 1]) {
    cafe.add(makeStrut(new THREE.Vector3(side * 0.12, 1.04, 0.52), new THREE.Vector3(side * 0.125, 1.04, 0.69), 0.013, mats.gunmetalMat));
    // Straight triangulated steel trellis frame (replaces curved noodle loop)
    const pHead = new THREE.Vector3(side * 0.10, 0.99, 0.44);
    const pFrontMid = new THREE.Vector3(side * 0.142, 0.82, 0.28);
    const pLowMid = new THREE.Vector3(side * 0.155, 0.70, 0.04);
    const pSeatFront = new THREE.Vector3(side * 0.138, 0.86, -0.18);
    const pSubLow = new THREE.Vector3(side * 0.142, 0.72, -0.34);
    const pTail = new THREE.Vector3(side * 0.13, 0.85, -0.68);
    cafe.add(makeStrut(pHead, pSeatFront, 0.017, mats.trellisRedMat));
    cafe.add(makeStrut(pHead, pFrontMid, 0.017, mats.trellisRedMat));
    cafe.add(makeStrut(pFrontMid, pLowMid, 0.016, mats.trellisRedMat));
    cafe.add(makeStrut(pFrontMid, pSeatFront, 0.014, mats.trellisRedMat));
    cafe.add(makeStrut(pLowMid, pSeatFront, 0.015, mats.trellisRedMat));
    cafe.add(makeStrut(pSeatFront, pTail, 0.017, mats.trellisRedMat));
    cafe.add(makeStrut(pLowMid, pSubLow, 0.014, mats.trellisRedMat));
    cafe.add(makeStrut(pSubLow, pTail, 0.014, mats.trellisRedMat));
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
  vespa.add(makeFrontFender(0.76, 0.33, 0.165, mats.paintMat));
  vespa.add(makeCockpit(0.76, 0.33, 1.24, 0.42, 0.86, mats, { hideForks: true, hasDash: false }));

  // Front monocoque legshield curving seamlessly up into the steering neck
  vespa.add(
    makeLoftedShell(
      [
        { z: 0.24, yBot: 0.35, yTop: 0.45, halfW: 0.22, exp: 3.0 },
        { z: 0.42, yBot: 0.40, yTop: 1.02, halfW: 0.255, exp: 2.3 },
        { z: 0.56, yBot: 0.52, yTop: 1.04, halfW: 0.22, exp: 2.2 },
        { z: 0.66, yBot: 0.68, yTop: 0.88, halfW: 0.125, exp: 2.0 },
      ],
      mats.paintMat, 26, 24
    )
  );
  // Solid flared painted steering column neck transitioning smoothly into headset (zero lollipop pinch)
  vespa.add(
    makeLoftedShell(
      [
        { z: 0.34, yBot: 0.84, yTop: 1.17, halfW: 0.125, exp: 2.2 },
        { z: 0.44, yBot: 0.82, yTop: 1.18, halfW: 0.142, exp: 2.15 },
        { z: 0.55, yBot: 0.88, yTop: 1.15, halfW: 0.108, exp: 2.1 },
      ],
      mats.paintMat, 14, 22
    )
  );
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.132, 0.024, 22), mats.chromeMat);
  neckCollar.position.set(0, 1.12, 0.44);
  vespa.add(neckCollar);

  // Rear monocoque body tub extending firmly forward beneath the full length of the brown saddle
  vespa.add(
    makeLoftedShell(
      [
        { z: -0.96, yBot: 0.48, yTop: 0.78, halfW: 0.165, exp: 2.0 },
        { z: -0.68, yBot: 0.38, yTop: 0.86, halfW: 0.285, exp: 2.05 },
        { z: -0.34, yBot: 0.37, yTop: 0.85, halfW: 0.255, exp: 2.05 },
        { z: -0.06, yBot: 0.36, yTop: 0.80, halfW: 0.185, exp: 2.15 },
        { z: 0.08, yBot: 0.35, yTop: 0.46, halfW: 0.215, exp: 2.8 },
        { z: 0.28, yBot: 0.35, yTop: 0.45, halfW: 0.22, exp: 2.9 },
      ],
      mats.paintMat, 30, 26
    )
  );
  // Textured step-through rubber floorboard mat
  const floorMat = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.032, 0.38), mats.creamMat);
  floorMat.position.set(0, 0.445, 0.18);
  vespa.add(floorMat);

  // Flush front horncast spine & trailing-link single-sided fork tucked cleanly inside wheel arch
  const horncast = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 0.30, 16), mats.chromeMat);
  horncast.position.set(0, 0.86, 0.59);
  horncast.rotation.x = -0.22;
  vespa.add(horncast);
  const vForkUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.38, 14), mats.brushedAluMat);
  vForkUpper.position.set(0.062, 0.52, 0.69);
  vForkUpper.rotation.x = -0.44;
  vForkUpper.castShadow = true;
  vespa.add(vForkUpper);
  const vLink = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.04, 0.11), mats.gunmetalMat);
  vLink.position.set(0.068, 0.34, 0.72);
  vLink.rotation.x = 0.25;
  vespa.add(vLink);

  // Lowered headset nacelle resting squarely on the chrome neck collar
  vespa.add(
    makeLoftedShell(
      [
        { z: 0.30, yBot: 1.13, yTop: 1.32, halfW: 0.145, exp: 2.0 },
        { z: 0.44, yBot: 1.11, yTop: 1.34, halfW: 0.20, exp: 2.0 },
        { z: 0.55, yBot: 1.14, yTop: 1.30, halfW: 0.14, exp: 2.0 },
      ],
      mats.paintMat, 14, 20
    )
  );
  vespa.add(makeRoundHeadlight(1.22, 0.55, 0.102, mats));

  // Seat base pan + brown leather saddle nested flush on top of rear body tub (zero floating gap!)
  vespa.add(
    makeLoftedShell(
      [
        { z: -0.56, yBot: 0.80, yTop: 0.86, halfW: 0.17, exp: 2.4 },
        { z: -0.28, yBot: 0.79, yTop: 0.85, halfW: 0.175, exp: 2.4 },
        { z: -0.08, yBot: 0.76, yTop: 0.83, halfW: 0.135, exp: 2.3 },
      ],
      mats.matteBlackMat, 14, 18
    )
  );
  vespa.add(
    makeLoftedShell(
      [
        { z: -0.56, yBot: 0.84, yTop: 0.97, halfW: 0.172, exp: 2.0 },
        { z: -0.28, yBot: 0.83, yTop: 0.96, halfW: 0.178, exp: 2.0 },
        { z: -0.08, yBot: 0.80, yTop: 0.93, halfW: 0.132, exp: 2.0 },
      ],
      mats.seatBrownMat, 18, 20
    )
  );

  // Sculpted rounded tapered CVT housing (replaces blunt flat rectangle) + 4-strut anchored cargo rack
  const vCvtGroup = new THREE.Group();
  vCvtGroup.position.set(-0.118, 0, 0);
  vCvtGroup.add(
    makeLoftedShell(
      [
        { z: -0.77, yBot: 0.28, yTop: 0.40, halfW: 0.036, exp: 2.1 },
        { z: -0.64, yBot: 0.26, yTop: 0.42, halfW: 0.048, exp: 2.2 },
        { z: -0.46, yBot: 0.27, yTop: 0.43, halfW: 0.050, exp: 2.2 },
        { z: -0.34, yBot: 0.29, yTop: 0.41, halfW: 0.040, exp: 2.1 },
      ],
      mats.gunmetalMat, 14, 18
    )
  );
  const clutchCap = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.026, 20), mats.brushedAluMat);
  clutchCap.rotation.z = Math.PI / 2;
  clutchCap.position.set(-0.042, 0.34, -0.71);
  vCvtGroup.add(clutchCap);
  const variatorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.026, 20), mats.brushedAluMat);
  variatorCap.rotation.z = Math.PI / 2;
  variatorCap.position.set(-0.044, 0.35, -0.43);
  vCvtGroup.add(variatorCap);
  vespa.add(vCvtGroup);
  addTwinRearShocks(vespa, -0.66, 0.64, -0.74, 0.33, 0.13, mats.chromeMat, mats);

  // Lowered chrome rack tightly seated over tail with 4 sturdy anchored struts + side rails
  const cargoRack = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.028, 0.44), mats.chromeMat);
  cargoRack.position.set(0, 0.825, -0.81);
  cargoRack.castShadow = true;
  vespa.add(cargoRack);
  for (const side of [-1, 1]) {
    vespa.add(makeStrut(new THREE.Vector3(side * 0.18, 0.82, -0.65), new THREE.Vector3(side * 0.22, 0.62, -0.58), 0.017, mats.chromeMat));
    vespa.add(makeStrut(new THREE.Vector3(side * 0.18, 0.82, -0.97), new THREE.Vector3(side * 0.15, 0.56, -0.84), 0.017, mats.chromeMat));
    vespa.add(makeStrut(new THREE.Vector3(side * 0.218, 0.835, -0.60), new THREE.Vector3(side * 0.218, 0.835, -1.02), 0.013, mats.chromeMat));
  }
  const boxPad = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.028, 0.41), mats.matteBlackMat);
  boxPad.position.set(0, 0.848, -0.81);
  vespa.add(boxPad);

  // Detailed courier cargo box with fitted hinged lid, wrap trim, side & rear clasps & rear reflector
  vespa.add(
    makeLoftedShell(
      [
        { z: -1.03, yBot: 0.855, yTop: 1.225, halfW: 0.225, exp: 4.2 },
        { z: -0.81, yBot: 0.855, yTop: 1.235, halfW: 0.242, exp: 4.2 },
        { z: -0.59, yBot: 0.855, yTop: 1.225, halfW: 0.225, exp: 4.2 },
      ],
      mats.creamMat, 12, 24
    )
  );
  vespa.add(
    makeLoftedShell(
      [
        { z: -1.05, yBot: 1.195, yTop: 1.315, halfW: 0.245, exp: 3.6 },
        { z: -0.81, yBot: 1.195, yTop: 1.33, halfW: 0.26, exp: 3.6 },
        { z: -0.57, yBot: 1.195, yTop: 1.315, halfW: 0.245, exp: 3.6 },
      ],
      mats.paintMat, 12, 24
    )
  );
  const boxBelt = new THREE.Mesh(new THREE.BoxGeometry(0.498, 0.034, 0.472), mats.matteBlackMat);
  boxBelt.position.set(0, 1.19, -0.81);
  vespa.add(boxBelt);
  const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.492, 0.022, 0.456), mats.chromeMat);
  lowerTrim.position.set(0, 0.94, -0.81);
  vespa.add(lowerTrim);
  for (const side of [-1, 1]) {
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.068, 0.056), mats.chromeMat);
    clasp.position.set(side * 0.244, 1.175, -0.81);
    vespa.add(clasp);
    const rearClasp = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.068, 0.024), mats.chromeMat);
    rearClasp.position.set(side * 0.11, 1.175, -1.044);
    vespa.add(rearClasp);
  }
  const boxReflector = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.048, 0.024), mats.taillightMat);
  boxReflector.position.set(0, 1.07, -1.042);
  vespa.add(boxReflector);

  vespa.add(makeTailPlate(-0.98, 0.72, mats));
  vespa.add(
    makeSweptExhaust(
      [
        new THREE.Vector3(0.06, 0.30, -0.34),
        new THREE.Vector3(0.18, 0.28, -0.46),
        new THREE.Vector3(0.23, 0.31, -0.56),
      ],
      -0.70, 0.34, 0.24, mats, { isChrome: true, pitch: 0.12, radius: 0.054 }
    )
  );
  vespa.add(makeSideStand(0.35, -0.04, mats));

  return { green: ninja, orange: cafe, purple: vespa };
}
