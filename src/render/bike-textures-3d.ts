import * as THREE from 'three';

export interface BikeProceduralTextures {
  tireBump: THREE.CanvasTexture;
  tireRough: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  paintFlakeBump: THREE.CanvasTexture;
  engineFinBump: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  rotorAlpha: THREE.CanvasTexture;
  rotorBump: THREE.CanvasTexture;
  dashMap: THREE.CanvasTexture;
  plateMap: THREE.CanvasTexture;
  chassisAo: THREE.CanvasTexture;
  tireAo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createTireTreadMaps(maxAniso: number): { bump: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#d4d4d4';
  bctx.fillRect(0, 0, 256, 256);

  // Subtle rubber grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 53 + (i % 17) * 29) % 256;
    const y = (i * 97 + (i % 31) * 19) % 256;
    bctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    bctx.fillRect(x, y, 2, 2);
  }

  // Deep center rain groove & directional V-sipes across the crown (middle V range)
  bctx.strokeStyle = '#181818';
  bctx.lineCap = 'round';
  bctx.lineWidth = 6;
  bctx.beginPath();
  bctx.moveTo(128, 0);
  bctx.lineTo(128, 256);
  bctx.stroke();

  bctx.lineWidth = 7;
  for (let y = -16; y < 272; y += 32) {
    bctx.beginPath();
    bctx.moveTo(116, y);
    bctx.quadraticCurveTo(84, y + 10, 56, y + 26);
    bctx.stroke();

    bctx.beginPath();
    bctx.moveTo(140, y + 16);
    bctx.quadraticCurveTo(172, y + 26, 200, y + 42);
    bctx.stroke();

    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.moveTo(96, y + 14);
    bctx.lineTo(66, y + 30);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(160, y + 30);
    bctx.lineTo(190, y + 46);
    bctx.stroke();
    bctx.lineWidth = 7;
  }

  const [rc, rctx] = makeCanvas(256, 256);
  const rg = rctx.createLinearGradient(0, 0, 256, 0);
  rg.addColorStop(0.0, '#c8c8c8');
  rg.addColorStop(0.28, '#ededed');
  rg.addColorStop(0.5, '#f2f2f2');
  rg.addColorStop(0.72, '#ededed');
  rg.addColorStop(1.0, '#c8c8c8');
  rctx.fillStyle = rg;
  rctx.fillRect(0, 0, 256, 256);
  rctx.globalAlpha = 0.25;
  rctx.drawImage(bc, 0, 0);

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(1, 7);
  bump.anisotropy = maxAniso;

  const rough = new THREE.CanvasTexture(rc);
  rough.wrapS = THREE.RepeatWrapping;
  rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(1, 7);
  rough.anisotropy = maxAniso;

  return { bump, rough };
}

function createLeatherPleatBump(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#929292';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal stitched saddle tuck-and-roll pleats
  for (let y = 0; y < 256; y += 32) {
    const g = ctx.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0.0, '#585858');
    g.addColorStop(0.18, '#a8a8a8');
    g.addColorStop(0.5, '#c2c2c2');
    g.addColorStop(0.82, '#a4a4a4');
    g.addColorStop(1.0, '#585858');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, 32);
  }

  // Fine pebble grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 41 + (i % 13) * 19) % 256;
    const y = (i * 79 + (i % 23) * 11) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createPaintFlakeBump(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const x = (i * 73 + (i % 29) * 17) % 256;
    const y = (i * 131 + (i % 19) * 23) % 256;
    const shade = i % 3 === 0 ? 152 : i % 3 === 1 ? 116 : 138;
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAniso;
  return tex;
}

function createEngineFinBump(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(0, y, 256, 7);
    ctx.fillStyle = '#2d2d2d';
    ctx.fillRect(0, y + 7, 256, 9);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCarbonMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 128, 128);
  const step = 8;
  for (let y = 0; y < 128; y += step) {
    for (let x = 0; x < 128; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x + step, y + step);
      if (diag) {
        g.addColorStop(0, '#303640');
        g.addColorStop(0.5, '#4b5563');
        g.addColorStop(1, '#1e242c');
      } else {
        g.addColorStop(0, '#12151a');
        g.addColorStop(0.5, '#252a32');
        g.addColorStop(1, '#0f1216');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createBrakeRotorMaps(maxAniso: number): { alpha: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ac, actx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const cx = 128;
  const cy = 128;

  actx.fillStyle = '#000000';
  actx.fillRect(0, 0, 256, 256);
  actx.fillStyle = '#ffffff';
  actx.beginPath();
  actx.arc(cx, cy, 122, 0, Math.PI * 2);
  actx.arc(cx, cy, 62, 0, Math.PI * 2, true);
  actx.fill();

  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, 256, 256);
  // Radial brushed steel streaks
  for (let r = 64; r < 120; r += 2) {
    const lum = 180 + Math.round(Math.sin(r * 1.9) * 32);
    bctx.strokeStyle = `rgb(${lum},${lum},${lum})`;
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.arc(cx, cy, r, 0, Math.PI * 2);
    bctx.stroke();
  }

  // Cross-drilled cooling hole pattern
  actx.fillStyle = '#000000';
  bctx.fillStyle = '#202020';
  for (let i = 0; i < 18; i++) {
    const baseA = (Math.PI * 2 * i) / 18;
    for (let j = 0; j < 3; j++) {
      const rr = 79 + j * 14;
      const a = baseA + j * 0.08;
      const hx = cx + Math.cos(a) * rr;
      const hy = cy + Math.sin(a) * rr;
      actx.beginPath();
      actx.arc(hx, hy, 4.4, 0, Math.PI * 2);
      actx.fill();
      bctx.beginPath();
      bctx.arc(hx, hy, 4.8, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const alpha = new THREE.CanvasTexture(ac);
  alpha.anisotropy = maxAniso;
  const bump = new THREE.CanvasTexture(bc);
  bump.anisotropy = maxAniso;
  return { alpha, bump };
}

function createDashMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 76, 48, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(128, 76, 48, Math.PI * 1.72, Math.PI * 1.92);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('00', 128, 86);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('KM/H', 128, 108);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createPlateMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 176);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('59-BM', 128, 84);
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('088.68', 128, 152);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRadialShadow(innerA: number, midA: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0.0, `rgba(2, 6, 23, ${innerA})`);
  g.addColorStop(0.45, `rgba(2, 6, 23, ${midA})`);
  g.addColorStop(1.0, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createBikeProceduralTextures(maxAniso: number): BikeProceduralTextures {
  const tire = createTireTreadMaps(maxAniso);
  const leatherBump = createLeatherPleatBump(maxAniso);
  const paintFlakeBump = createPaintFlakeBump(maxAniso);
  const engineFinBump = createEngineFinBump(maxAniso);
  const carbonMap = createCarbonMap(maxAniso);
  const rotor = createBrakeRotorMaps(maxAniso);
  const dashMap = createDashMap(maxAniso);
  const plateMap = createPlateMap(maxAniso);
  const chassisAo = createRadialShadow(0.58, 0.28);
  const tireAo = createRadialShadow(0.76, 0.34);

  return {
    tireBump: tire.bump,
    tireRough: tire.rough,
    leatherBump,
    paintFlakeBump,
    engineFinBump,
    carbonMap,
    rotorAlpha: rotor.alpha,
    rotorBump: rotor.bump,
    dashMap,
    plateMap,
    chassisAo,
    tireAo,
    dispose: () => {
      tire.bump.dispose();
      tire.rough.dispose();
      leatherBump.dispose();
      paintFlakeBump.dispose();
      engineFinBump.dispose();
      carbonMap.dispose();
      rotor.alpha.dispose();
      rotor.bump.dispose();
      dashMap.dispose();
      plateMap.dispose();
      chassisAo.dispose();
      tireAo.dispose();
    },
  };
}
