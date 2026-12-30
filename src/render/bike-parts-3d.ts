import * as THREE from 'three';
import { makeLoftedShell, type BikeModelMaterials } from './bike-loft-3d.ts';

export function makeSweptExhaust(
  headerPts: THREE.Vector3[],
  endZ: number,
  endY: number,
  xSide: number,
  mats: BikeModelMaterials,
  opts: { isChrome?: boolean; isCarbon?: boolean; pitch?: number; radius?: number } = {}
): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(headerPts);
  const header = new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 0.024, 10, false), mats.chromeMat);
  header.castShadow = true;
  g.add(header);

  const pitch = opts.pitch ?? 0.22;
  const mRad = opts.radius ?? 0.068;
  const mGroup = new THREE.Group();
  mGroup.position.set(xSide, endY, endZ);
  mGroup.rotation.x = -pitch;

  const mPts = [
    new THREE.Vector2(0.025, -0.26),
    new THREE.Vector2(mRad * 0.78, -0.20),
    new THREE.Vector2(mRad, 0.14),
    new THREE.Vector2(mRad * 0.86, 0.27),
  ];
  const mufflerGeo = new THREE.LatheGeometry(mPts, 22);
  mufflerGeo.rotateX(-Math.PI / 2);
  const mufflerMat = opts.isChrome ? mats.chromeMat : opts.isCarbon ? mats.carbonMat : mats.gunmetalMat;
  const muffler = new THREE.Mesh(mufflerGeo, mufflerMat);
  muffler.scale.set(0.76, 1.06, 1.0);
  muffler.castShadow = true;
  mGroup.add(muffler);

  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(mRad * 0.88, mRad * 0.82, 0.30, 14, 1, true, -0.85, 1.7),
    mats.brushedAluMat
  );
  shield.rotation.x = Math.PI / 2;
  shield.rotation.z = xSide >= 0 ? -Math.PI / 2 : Math.PI / 2;
  shield.position.set(Math.sign(xSide) * 0.012, 0, -0.02);
  mGroup.add(shield);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(mRad * 0.82, mRad * 0.62, 0.075, 16),
    opts.isChrome ? mats.gunmetalMat : mats.carbonMat
  );
  cap.rotation.x = Math.PI / 2;
  cap.scale.set(0.76, 1.0, 1.04);
  cap.position.set(0, 0, -0.30);
  mGroup.add(cap);

  const bore = new THREE.Mesh(new THREE.CylinderGeometry(mRad * 0.34, mRad * 0.34, 0.03, 14), mats.matteBlackMat);
  bore.rotation.x = Math.PI / 2;
  bore.position.set(0, 0, -0.33);
  mGroup.add(bore);

  g.add(mGroup);
  return g;
}

export function makeCoilRearShock(
  top: THREE.Vector3,
  bottom: THREE.Vector3,
  springMat: THREE.Material,
  mats: BikeModelMaterials
): THREE.Group {
  const g = new THREE.Group();
  const dir = bottom.clone().sub(top);
  const len = dir.length();
  const mid = top.clone().add(bottom).multiplyScalar(0.5);
  g.position.copy(mid);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());

  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 10), mats.chromeMat));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len * 0.42, 12), mats.gunmetalMat);
  body.position.y = len * 0.22;
  g.add(body);

  const turns = 7;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const a = t * Math.PI * 2 * turns;
    pts.push(new THREE.Vector3(Math.cos(a) * 0.034, (0.34 - t * 0.68) * len, Math.sin(a) * 0.034));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0085, 6, false), springMat));
  return g;
}

export function makeCockpit(
  frontZ: number,
  wheelR: number,
  barY: number,
  barZ: number,
  barW: number,
  mats: BikeModelMaterials,
  opts: { isUSDGold?: boolean; isClipOn?: boolean; hideForks?: boolean; hasDash?: boolean } = {}
): THREE.Group {
  const g = new THREE.Group();
  const dx = 0.12;
  const topY = barY - 0.11;
  const dy = topY - wheelR;
  const dz = frontZ - barZ;
  const forkLen = Math.hypot(dy, dz);
  const forkTilt = -Math.atan2(dz, dy);

  if (!opts.hideForks) {
    for (const side of [-1, 1]) {
      const upper = new THREE.Mesh(
        new THREE.CylinderGeometry(opts.isUSDGold ? 0.034 : 0.024, opts.isUSDGold ? 0.032 : 0.023, forkLen * 0.62, 16),
        opts.isUSDGold ? mats.goldForkMat : mats.chromeMat
      );
      upper.position.set(side * dx, topY - dy * 0.30, barZ + dz * 0.30);
      upper.rotation.x = forkTilt;
      upper.castShadow = true;
      g.add(upper);

      const lower = new THREE.Mesh(
        new THREE.CylinderGeometry(opts.isUSDGold ? 0.025 : 0.035, opts.isUSDGold ? 0.025 : 0.032, forkLen * 0.50, 16),
        opts.isUSDGold ? mats.chromeMat : mats.gunmetalMat
      );
      lower.position.set(side * dx, wheelR + dy * 0.25, frontZ - dz * 0.25);
      lower.rotation.x = forkTilt;
      lower.castShadow = true;
      g.add(lower);
    }
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.036, 0.09), mats.gunmetalMat);
    clamp.position.set(0, topY + 0.01, barZ + 0.01);
    g.add(clamp);
    const lowClamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.038, 0.095), mats.gunmetalMat);
    lowClamp.position.set(0, topY - 0.16, barZ + 0.07);
    lowClamp.rotation.x = forkTilt;
    g.add(lowClamp);
  }

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, barW * 0.72, 12), mats.gunmetalMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, barY, barZ);
  g.add(bar);

  for (const side of [-1, 1]) {
    const gy = barY - (opts.isClipOn ? 0.038 : 0.008);
    const gz = barZ - (opts.isClipOn ? 0.038 : 0.022);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.17, 14), mats.tireMat);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = side * (opts.isClipOn ? -0.26 : -0.14);
    grip.position.set(side * (barW * 0.42), gy, gz);
    g.add(grip);

    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.03, 12), mats.chromeMat);
    endCap.rotation.z = Math.PI / 2;
    endCap.position.set(side * (barW * 0.515), gy, gz - 0.012);
    g.add(endCap);

    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.068), mats.matteBlackMat);
    pod.position.set(side * (barW * 0.31), gy, gz + 0.01);
    g.add(pod);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.013, 0.022), mats.brushedAluMat);
    lever.position.set(side * (barW * 0.39), gy - 0.012, gz + 0.052);
    lever.rotation.y = side * -0.18;
    g.add(lever);

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.23, 8), mats.gunmetalMat);
    stalk.position.set(side * (barW * 0.33), gy + 0.11, gz + 0.015);
    stalk.rotation.z = -side * 0.30;
    stalk.rotation.x = 0.08;
    g.add(stalk);

    const mirrorHousing = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), mats.matteBlackMat);
    mirrorHousing.scale.set(1.22, 0.62, 0.36);
    mirrorHousing.position.set(side * (barW * 0.42), gy + 0.22, gz + 0.022);
    mirrorHousing.rotation.z = side * 0.12;
    mirrorHousing.rotation.y = -side * 0.22;
    mirrorHousing.castShadow = true;
    g.add(mirrorHousing);

    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), mats.mirrorGlassMat);
    glass.scale.set(1.18, 0.56, 1);
    glass.position.set(side * (barW * 0.42), gy + 0.22, gz + 0.001);
    glass.rotation.y = Math.PI - side * 0.22;
    g.add(glass);
  }

  if (opts.hasDash !== false) {
    const dashBezel = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.095, 0.04), mats.matteBlackMat);
    dashBezel.position.set(0, barY + 0.055, barZ + 0.075);
    dashBezel.rotation.x = -0.58;
    g.add(dashBezel);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.072), mats.dashMat);
    screen.position.set(0, barY + 0.068, barZ + 0.056);
    screen.rotation.x = Math.PI - 0.58;
    g.add(screen);
  }

  return g;
}

export function makeTailPlate(zPos: number, yPos: number, mats: BikeModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.045), mats.matteBlackMat);
  arm.position.set(0, yPos - 0.06, zPos - 0.07);
  arm.rotation.x = -0.45;
  g.add(arm);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.145, 0.014), mats.plateMat);
  plate.position.set(0, yPos - 0.14, zPos - 0.13);
  plate.rotation.x = -0.35;
  plate.castShadow = true;
  g.add(plate);

  for (const side of [-1, 1]) {
    const turn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), mats.amberMat);
    turn.scale.set(1.4, 0.72, 0.75);
    turn.position.set(side * 0.14, yPos - 0.03, zPos - 0.06);
    g.add(turn);
  }
  return g;
}

export function makeEngineAndStand(yCenter: number, zCenter: number, mats: BikeModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.add(
    makeLoftedShell(
      [
        { z: zCenter - 0.18, yBot: yCenter - 0.11, yTop: yCenter + 0.09, halfW: 0.105, exp: 2.0 },
        { z: zCenter, yBot: yCenter - 0.13, yTop: yCenter + 0.12, halfW: 0.125, exp: 2.0 },
        { z: zCenter + 0.16, yBot: yCenter - 0.10, yTop: yCenter + 0.08, halfW: 0.095, exp: 2.0 },
      ],
      mats.gunmetalMat,
      12,
      18
    )
  );

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.20, 16), mats.brushedAluMat);
  cyl.rotation.x = Math.PI / 2 - 0.14;
  cyl.position.set(0, yCenter + 0.015, zCenter + 0.20);
  cyl.castShadow = true;
  g.add(cyl);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.014, 0.125), mats.gunmetalMat);
    fin.position.set(0, yCenter + 0.005 + i * 0.006, zCenter + 0.14 + i * 0.038);
    fin.rotation.x = Math.PI / 2 - 0.14;
    g.add(fin);
  }

  const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.28, 24), mats.brushedAluMat);
  clutch.rotation.z = Math.PI / 2;
  clutch.position.set(0, yCenter - 0.015, zCenter - 0.04);
  clutch.castShadow = true;
  g.add(clutch);
  const statorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.305, 20), mats.chromeMat);
  statorCap.rotation.z = Math.PI / 2;
  statorCap.position.set(0, yCenter + 0.005, zCenter + 0.02);
  g.add(statorCap);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.10, 8), mats.gunmetalMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(side * 0.15, yCenter - 0.11, zCenter - 0.08);
    g.add(arm);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.09, 10), mats.tireMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(side * 0.22, yCenter - 0.11, zCenter - 0.08);
    g.add(peg);
  }
  return g;
}

export function makeStrut(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  segs = 10
): THREE.Mesh {
  const len = p1.distanceTo(p2);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segs), mat);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
  mesh.castShadow = true;
  return mesh;
}

export function makeSideStand(yAttach: number, zAttach: number, mats: BikeModelMaterials): THREE.Mesh {
  const pTop = new THREE.Vector3(-0.15, yAttach, zAttach);
  const pBot = new THREE.Vector3(-0.28, 0.006, zAttach - 0.06);
  return makeStrut(pTop, pBot, 0.014, mats.gunmetalMat, 8);
}

export function makeRoundHeadlight(y: number, z: number, radius: number, mats: BikeModelMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, y, z);

  const bucket = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.gunmetalMat
  );
  bucket.rotation.x = -Math.PI / 2;
  g.add(bucket);

  const reflector = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.88, 28), mats.matteBlackMat);
  reflector.position.z = 0.024;
  g.add(reflector);

  const innerChrome = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.52, radius * 0.08, 10, 24), mats.chromeMat);
  innerChrome.position.z = 0.032;
  g.add(innerChrome);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.12, 12, 28), mats.chromeMat);
  bezel.position.z = 0.036;
  g.add(bezel);

  const drlRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.80, 0.0085, 8, 28), mats.drlMat);
  drlRing.position.z = 0.044;
  g.add(drlRing);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.34, 16, 12), mats.headlightLedMat);
  bulb.scale.set(1, 1, 0.52);
  bulb.position.z = 0.042;
  g.add(bulb);

  const lens = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.90, 20, 14), mats.glassClearMat);
  lens.scale.set(1, 1, 0.28);
  lens.position.z = 0.056;
  g.add(lens);
  return g;
}
