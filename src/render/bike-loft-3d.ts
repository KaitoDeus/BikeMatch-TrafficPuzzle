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

export function makeDetailedWheel(opts: WheelOptions, mats: BikeModelMaterials): THREE.Group {
  const { zPos, outerR, width, style, hasDisc, hasDualDisc, rimAccent } = opts;
  const wg = new THREE.Group();
  wg.position.set(0, outerR, zPos);

  const rimR = outerR * (style === 'wire' ? 0.79 : 0.74);
  wg.add(makeProfiledTire(outerR, width, rimR, mats.tireMat));

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR + 0.004, rimR + 0.004, width * 0.76, 40, 1, true),
    style === 'wire' ? mats.chromeMat : mats.gunmetalMat
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.material.side = THREE.DoubleSide;
  wg.add(barrel);

  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(rimR + 0.002, 0.009, 10, 44),
      rimAccent ? mats.paintMat : mats.chromeMat
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.x = side * width * 0.375;
    wg.add(lip);
  }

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
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.036, len, wThick), mats.gunmetalMat);
        spoke.position.copy(p1).add(p2).multiplyScalar(0.5);
        spoke.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        spoke.castShadow = true;
        wg.add(spoke);
      }
    }
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(outerR * 0.16, outerR * 0.16, width * 0.92, 20),
    style === 'wire' ? mats.chromeMat : mats.brushedAluMat
  );
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, width * 1.16, 12), mats.chromeMat);
  axle.rotation.z = Math.PI / 2;
  wg.add(axle);

  const discSides = hasDualDisc ? [-1, 1] : hasDisc ? [1] : [];
  for (const s of discSides) {
    const discR = rimR * 0.66;
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(discR * 2, discR * 2), mats.rotorMat);
    disc.rotation.y = Math.PI / 2;
    disc.position.x = s * (width * 0.44);
    wg.add(disc);

    const carrier = new THREE.Mesh(new THREE.TorusGeometry(discR * 0.50, 0.014, 10, 24), mats.goldForkMat);
    carrier.rotation.y = Math.PI / 2;
    carrier.position.x = s * (width * 0.445);
    wg.add(carrier);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.115, 0.072), mats.caliperMat);
    caliper.position.set(s * (width * 0.46), discR * 0.52, -discR * 0.62);
    caliper.rotation.x = 0.65;
    caliper.castShadow = true;
    wg.add(caliper);
  }

  return wg;
}

export function makeFrontFender(frontZ: number, wheelR: number, width: number, mat: THREE.Material): THREE.Mesh {
  const r = wheelR + 0.032;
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
