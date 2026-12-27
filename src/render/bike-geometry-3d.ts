import * as THREE from 'three';

export interface BikeModelMaterials {
  paintMat: THREE.MeshPhysicalMaterial;
  accentPaintMat: THREE.MeshPhysicalMaterial;
  matteBlackMat: THREE.MeshStandardMaterial;
  gunmetalMat: THREE.MeshStandardMaterial;
  creamMat: THREE.MeshPhysicalMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  brushedAluMat: THREE.MeshStandardMaterial;
  goldForkMat: THREE.MeshStandardMaterial;
  caliperMat: THREE.MeshStandardMaterial;
  trellisRedMat: THREE.MeshStandardMaterial;
  carbonMat: THREE.MeshPhysicalMaterial;
  tireMat: THREE.MeshStandardMaterial;
  seatBlackMat: THREE.MeshStandardMaterial;
  seatBrownMat: THREE.MeshStandardMaterial;
  glassClearMat: THREE.MeshPhysicalMaterial;
  glassDarkMat: THREE.MeshPhysicalMaterial;
  mirrorGlassMat: THREE.MeshPhysicalMaterial;
  rotorMat: THREE.MeshStandardMaterial;
  headlightLedMat: THREE.MeshStandardMaterial;
  drlMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  dashMat: THREE.MeshBasicMaterial;
  plateMat: THREE.MeshStandardMaterial;
}

/**
 * Cross-section station for sculpted 3D lofted bodywork along Z (+Z = front, +Y = up).
 * - z: longitudinal coordinate
 * - yBot / yTop: bottom and top spine profile
 * - halfW: maximum half-width at station
 * - exp: superellipse roundness (2.0 = smooth ellipse, 2.8 = taut automotive fairing, 4.0 = crisp chamfered box)
 * - waist: optional pinch factor on lower flank (-0.3..0.3)
 */
export interface LoftStation {
  z: number;
  yBot: number;
  yTop: number;
  halfW: number;
  exp?: number;
  waist?: number;
}

function catmull1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleStations(stations: LoftStation[], steps: number): LoftStation[] {
  const n = stations.length;
  if (n < 2) return stations;
  const out: LoftStation[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * (n - 1);
    const idx = Math.min(n - 2, Math.floor(u));
    const t = u - idx;
    const s0 = stations[Math.max(0, idx - 1)];
    const s1 = stations[idx];
    const s2 = stations[idx + 1];
    const s3 = stations[Math.min(n - 1, idx + 2)];
    out.push({
      z: catmull1D(s0.z, s1.z, s2.z, s3.z, t),
      yBot: catmull1D(s0.yBot, s1.yBot, s2.yBot, s3.yBot, t),
      yTop: catmull1D(s0.yTop, s1.yTop, s2.yTop, s3.yTop, t),
      halfW: Math.max(0.008, catmull1D(s0.halfW, s1.halfW, s2.halfW, s3.halfW, t)),
      exp: Math.max(1.6, catmull1D(s0.exp ?? 2.3, s1.exp ?? 2.3, s2.exp ?? 2.3, s3.exp ?? 2.3, t)),
      waist: catmull1D(s0.waist ?? 0, s1.waist ?? 0, s2.waist ?? 0, s3.waist ?? 0, t),
    });
  }
  return out;
}

/**
 * Generates a genuinely sculpted, rounded 3D motorcycle shell with smooth cross-section curves,
 * domed nose/tail end-caps, clean UVs, and welded normals (replaces flat extruded Duplo slabs).
 */
export function makeLoftedShell(
  stations: LoftStation[],
  mat: THREE.Material,
  longSteps = 28,
  radSegs = 24,
  closeEnds = true
): THREE.Mesh {
  const sampled = sampleStations(stations, longSteps);
  const rings: LoftStation[] = [];
  if (closeEnds) {
    const first = sampled[0];
    rings.push({
      z: first.z - 0.012,
      yBot: (first.yBot + first.yTop) * 0.5 - 0.005,
      yTop: (first.yBot + first.yTop) * 0.5 + 0.005,
      halfW: 0.005,
      exp: 2.0,
      waist: 0,
    });
  }
  for (const s of sampled) rings.push(s);
  if (closeEnds) {
    const last = sampled[sampled.length - 1];
    rings.push({
      z: last.z + 0.012,
      yBot: (last.yBot + last.yTop) * 0.5 - 0.005,
      yTop: (last.yBot + last.yTop) * 0.5 + 0.005,
      halfW: 0.005,
      exp: 2.0,
      waist: 0,
    });
  }

  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringStride = radSegs + 1;

  for (let i = 0; i < rings.length; i++) {
    const st = rings[i];
    const yc = (st.yBot + st.yTop) * 0.5;
    const hr = Math.max(0.005, (st.yTop - st.yBot) * 0.5);
    const e = st.exp ?? 2.3;
    const pow = 2.0 / e;
    const w = st.waist ?? 0;
    const vCoord = i / (rings.length - 1);

    for (let j = 0; j <= radSegs; j++) {
      const ang = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const sx = Math.sign(sa) * Math.pow(Math.abs(sa), pow);
      const sy = Math.sign(ca) * Math.pow(Math.abs(ca), pow);
      const flankMod = 1 + w * (1 - sy * sy) * (sy < 0 ? 1.2 : 0.45);
      verts.push(sx * st.halfW * flankMod, yc + sy * hr, st.z);
      uvs.push(j / radSegs, vCoord);
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * ringStride + j;
      const b = a + 1;
      const c = (i + 1) * ringStride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Profiled motorcycle tire built with LatheGeometry (rounded sport crown, crisp sidewall beads).
 */
export function makeProfiledTire(outerR: number, sectionW: number, rimR: number, mat: THREE.Material): THREE.Mesh {
  const halfW = sectionW * 0.5;
  const sideH = outerR - rimR;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimR, -halfW * 0.72),
    new THREE.Vector2(rimR + sideH * 0.26, -halfW * 0.94),
    new THREE.Vector2(rimR + sideH * 0.56, -halfW * 1.0),
    new THREE.Vector2(outerR - sideH * 0.16, -halfW * 0.72),
    new THREE.Vector2(outerR - sideH * 0.03, -halfW * 0.34),
    new THREE.Vector2(outerR, 0),
    new THREE.Vector2(outerR - sideH * 0.03, halfW * 0.34),
    new THREE.Vector2(outerR - sideH * 0.16, halfW * 0.72),
    new THREE.Vector2(rimR + sideH * 0.56, halfW * 1.0),
    new THREE.Vector2(rimR + sideH * 0.26, halfW * 0.94),
    new THREE.Vector2(rimR, halfW * 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateZ(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface WheelOptions {
  zPos: number;
  outerR: number;
  width: number;
  style: 'yspoke' | 'cast5' | 'wire';
  hasDisc: boolean;
  hasDualDisc?: boolean;
  rimAccent?: boolean;
}

/**
 * Multi-layer realistic motorcycle wheel: profiled tire, deep-dish alloy barrel,
 * Y-split/wire spokes, machined hub, axle bolts, cross-drilled brake rotor & caliper.
 */
export function makeDetailedWheel(opts: WheelOptions, mats: BikeModelMaterials): THREE.Group {
  const { zPos, outerR, width, style, hasDisc, hasDualDisc, rimAccent } = opts;
  const wg = new THREE.Group();
  wg.position.set(0, outerR, zPos);

  const rimR = outerR * (style === 'wire' ? 0.79 : 0.74);
  wg.add(makeProfiledTire(outerR, width, rimR, mats.tireMat));

  // Alloy wheel barrel (outer lip + recessed inner well)
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR + 0.004, rimR + 0.004, width * 0.76, 40, 1, true),
    style === 'wire' ? mats.chromeMat : mats.gunmetalMat
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.material.side = THREE.DoubleSide;
  wg.add(barrel);

  // Polished diamond-cut rim pinstripe rings on both flanges
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(rimR + 0.002, 0.009, 10, 44),
      rimAccent ? mats.paintMat : mats.chromeMat
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.x = side * width * 0.375;
    wg.add(lip);
  }

  // Spokes
  if (style === 'wire') {
    const count = 24;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      const side = i % 2 === 0 ? 1 : -1;
      const lean = i % 4 < 2 ? 0.28 : -0.28;
      const p1 = new THREE.Vector3(side * 0.042, Math.cos(ang + lean) * 0.055, Math.sin(ang + lean) * 0.055);
      const p2 = new THREE.Vector3(0, Math.cos(ang) * (rimR - 0.004), Math.sin(ang) * (rimR - 0.004));
      const len = p1.distanceTo(p2);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, len, 6), mats.chromeMat);
      sp.position.copy(p1).add(p2).multiplyScalar(0.5);
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
      wg.add(sp);
    }
  } else {
    const pairs = 5;
    const branch = style === 'yspoke' ? 0.22 : 0;
    for (let i = 0; i < pairs; i++) {
      const base = (Math.PI * 2 * i) / pairs;
      const offsets = style === 'yspoke' ? [-branch, branch] : [0];
      for (const off of offsets) {
        const p1 = new THREE.Vector3(0, Math.cos(base) * 0.05, Math.sin(base) * 0.05);
        const p2 = new THREE.Vector3(0, Math.cos(base + off) * (rimR - 0.005), Math.sin(base + off) * (rimR - 0.005));
        const len = p1.distanceTo(p2);
        const wThick = style === 'yspoke' ? 0.015 : 0.022;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, len, wThick),
          mats.gunmetalMat
        );
        spoke.position.copy(p1).add(p2).multiplyScalar(0.5);
        spoke.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        spoke.castShadow = true;
        wg.add(spoke);
      }
    }
  }

  // Central machined hub + axle nut caps
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(outerR * 0.16, outerR * 0.16, width * 0.92, 20),
    style === 'wire' ? mats.chromeMat : mats.brushedAluMat
  );
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);
  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, width * 1.16, 12),
    mats.chromeMat
  );
  axle.rotation.z = Math.PI / 2;
  wg.add(axle);

  // Cross-drilled steel brake discs + anodized caliper
  const discSides = hasDualDisc ? [-1, 1] : hasDisc ? [1] : [];
  for (const s of discSides) {
    const discR = rimR * 0.66;
    const discGeo = new THREE.PlaneGeometry(discR * 2, discR * 2);
    const disc = new THREE.Mesh(discGeo, mats.rotorMat);
    disc.rotation.y = Math.PI / 2;
    disc.position.x = s * (width * 0.44);
    wg.add(disc);

    // Anodized gold/bronze inner carrier ring + floating bobbins
    const carrier = new THREE.Mesh(
      new THREE.TorusGeometry(discR * 0.50, 0.014, 10, 24),
      mats.goldForkMat
    );
    carrier.rotation.y = Math.PI / 2;
    carrier.position.x = s * (width * 0.445);
    wg.add(carrier);

    // Radial brake caliper clamped near rear-top quadrant of disc
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.115, 0.072), mats.caliperMat);
    caliper.position.set(s * (width * 0.46), discR * 0.52, -discR * 0.62);
    caliper.rotation.x = 0.65;
    caliper.castShadow = true;
    wg.add(caliper);
  }

  return wg;
}

/** Curved lofted front mudguard hugging tightly around the front tire radius. */
export function makeFrontFender(frontZ: number, wheelR: number, width: number, mat: THREE.Material): THREE.Mesh {
  const r = wheelR + 0.032;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = -0.68 + (i / 14) * 1.48;
    pts.push(new THREE.Vector3(0, wheelR + Math.cos(a) * r, frontZ + Math.sin(a) * r));
  }
  const geo = new THREE.CylinderGeometry(r, r, width * 1.06, 26, 1, true, -0.78, 1.56);
  geo.rotateZ(Math.PI / 2);
  geo.rotateX(-Math.PI / 2 + 0.08);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, wheelR + 0.01, frontZ);
  mesh.material.side = THREE.DoubleSide;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Swept stainless header pipe + tapered megaphone muffler + carbon cap + dark exhaust bore. */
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
  const header = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 26, 0.024, 10, false),
    mats.chromeMat
  );
  header.castShadow = true;
  g.add(header);

  const pitch = opts.pitch ?? 0.22;
  const mRad = opts.radius ?? 0.068;
  // Mount muffler, heat shield, cap & recessed bore inside ONE local tilted group (zero floating gaps!)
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
  // Rotate so thin inlet points +Z (forward to header), thick outlet points -Z (rear)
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

  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(mRad * 0.34, mRad * 0.34, 0.03, 14),
    mats.matteBlackMat
  );
  bore.rotation.x = Math.PI / 2;
  bore.position.set(0, 0, -0.33);
  mGroup.add(bore);

  g.add(mGroup);
  return g;
}

/** Helical coil-over rear shock absorber with chrome rod + anodized spring. */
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

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 10), mats.chromeMat);
  g.add(rod);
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
  const spring = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0085, 6, false),
    springMat
  );
  g.add(spring);
  return g;
}

/** Sculpted handlebars with CNC triple-clamp, grips, levers, TFT dash & teardrop glass mirrors. */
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
    // Lower & upper triple-clamp yokes
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.036, 0.09), mats.gunmetalMat);
    clamp.position.set(0, topY + 0.01, barZ + 0.01);
    g.add(clamp);
    const lowClamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.038, 0.095), mats.gunmetalMat);
    lowClamp.position.set(0, topY - 0.16, barZ + 0.07);
    lowClamp.rotation.x = forkTilt;
    g.add(lowClamp);
  }

  // Swept steel bar tube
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

    // Angled stalks + teardrop rearview mirrors with reflective glass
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

/** Realistic rear fender stalk + Vietnam-style plate (`59-BM 088.68`) + glowing tail light. */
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

/** Sculpted rounded aluminum engine crankcase with finned cylinder barrel, clutch cover & footpegs. */
export function makeEngineAndStand(yCenter: number, zCenter: number, mats: BikeModelMaterials): THREE.Group {
  const g = new THREE.Group();

  // Rounded cast-aluminum crankcase body (replaces blocky black cube)
  const caseBody = makeLoftedShell(
    [
      { z: zCenter - 0.18, yBot: yCenter - 0.11, yTop: yCenter + 0.09, halfW: 0.105, exp: 2.0 },
      { z: zCenter, yBot: yCenter - 0.13, yTop: yCenter + 0.12, halfW: 0.125, exp: 2.0 },
      { z: zCenter + 0.16, yBot: yCenter - 0.10, yTop: yCenter + 0.08, halfW: 0.095, exp: 2.0 },
    ],
    mats.gunmetalMat,
    12,
    18
  );
  g.add(caseBody);

  // Horizontal air-cooled finned cylinder protruding forward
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

  // Polished machined side clutch & stator domes
  const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.28, 24), mats.brushedAluMat);
  clutch.rotation.z = Math.PI / 2;
  clutch.position.set(0, yCenter - 0.015, zCenter - 0.04);
  clutch.castShadow = true;
  g.add(clutch);
  const statorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.305, 20), mats.chromeMat);
  statorCap.rotation.z = Math.PI / 2;
  statorCap.position.set(0, yCenter + 0.005, zCenter + 0.02);
  g.add(statorCap);

  // Rider footpegs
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

/** Subtle realistic side kickstand anchored down cleanly to ground y=0. */
export function makeSideStand(yAttach: number, zAttach: number, mats: BikeModelMaterials): THREE.Mesh {
  const pTop = new THREE.Vector3(-0.15, yAttach, zAttach);
  const pBot = new THREE.Vector3(-0.28, 0.006, zAttach - 0.06);
  const len = pTop.distanceTo(pBot);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, len, 8), mats.gunmetalMat);
  stand.position.copy(pTop).add(pBot).multiplyScalar(0.5);
  stand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pBot.clone().sub(pTop).normalize());
  stand.castShadow = true;
  return stand;
}

/** Round chrome-bezel projector headlight with dark reflector recess, LED halo ring & clear glass dome. */
export function makeRoundHeadlight(
  y: number,
  z: number,
  radius: number,
  mats: BikeModelMaterials
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, y, z);

  // Dark housing bucket sitting slightly behind the bezel
  const bucket = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.0, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.gunmetalMat
  );
  bucket.rotation.x = -Math.PI / 2;
  g.add(bucket);

  // Recessed chrome reflector bowl (facing +Z so cowl never clips through)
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
