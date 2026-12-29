import type { GameState } from '../core/types.ts';
import hanoiBgUrl from '../assets/bg-hanoi.webp';
import danangBgUrl from '../assets/bg-danang.webp';
import hueBgUrl from '../assets/bg-hue.webp';
import nhatrangBgUrl from '../assets/bg-nhatrang.webp';
import hcmcBgUrl from '../assets/bg-hcmc.webp';
import phuquocBgUrl from '../assets/bg-phuquoc.webp';
import hoianBgUrl from '../assets/bg-hoian.webp';
import sapaBgUrl from '../assets/bg-sapa.webp';
import halongBgUrl from '../assets/bg-halong.webp';
import canthoBgUrl from '../assets/bg-cantho.webp';
import dalatBgUrl from '../assets/bg-dalat.webp';
import ninhbinhBgUrl from '../assets/bg-ninhbinh.webp';
import quynhonBgUrl from '../assets/bg-quynhon.webp';
import catbaBgUrl from '../assets/bg-catba.webp';
import condaoBgUrl from '../assets/bg-condao.webp';
import phongnhaBgUrl from '../assets/bg-phongnha.webp';

const THEME_BG_URLS: Record<string, string> = {
  hanoi: hanoiBgUrl,
  danang: danangBgUrl,
  hue: hueBgUrl,
  nhatrang: nhatrangBgUrl,
  hcmc: hcmcBgUrl,
  phuquoc: phuquocBgUrl,
  hoian: hoianBgUrl,
  sapa: sapaBgUrl,
  halong: halongBgUrl,
  cantho: canthoBgUrl,
  dalat: dalatBgUrl,
  ninhbinh: ninhbinhBgUrl,
  quynhon: quynhonBgUrl,
  catba: catbaBgUrl,
  condao: condaoBgUrl,
  phongnha: phongnhaBgUrl,
};

const THEME_PALETTES: Record<
  string,
  { skyTop: string; skyBot: string; groundTop: string; groundBot: string; scrimTop: string; scrimBot: string }
> = {
  hanoi: {
    skyTop: '#38BDF8',
    skyBot: '#E0F2FE',
    groundTop: '#34D399',
    groundBot: '#064E3B',
    scrimTop: 'rgba(15, 23, 42, 0.16)',
    scrimBot: 'rgba(6, 78, 59, 0.28)',
  },
  danang: {
    skyTop: '#0EA5E9',
    skyBot: '#E0F2FE',
    groundTop: '#38BDF8',
    groundBot: '#0C4A6E',
    scrimTop: 'rgba(15, 23, 42, 0.14)',
    scrimBot: 'rgba(12, 74, 110, 0.28)',
  },
  hue: {
    skyTop: '#38BDF8',
    skyBot: '#F0F9FF',
    groundTop: '#4ADE80',
    groundBot: '#14532D',
    scrimTop: 'rgba(15, 23, 42, 0.10)',
    scrimBot: 'rgba(20, 83, 45, 0.22)',
  },
  nhatrang: {
    skyTop: '#0284C7',
    skyBot: '#E0F2FE',
    groundTop: '#FDE68A',
    groundBot: '#B45309',
    scrimTop: 'rgba(15, 23, 42, 0.10)',
    scrimBot: 'rgba(120, 53, 15, 0.22)',
  },
  hcmc: {
    skyTop: '#0369A1',
    skyBot: '#BAE6FD',
    groundTop: '#60A5FA',
    groundBot: '#1E3A8A',
    scrimTop: 'rgba(15, 23, 42, 0.12)',
    scrimBot: 'rgba(15, 23, 42, 0.30)',
  },
  phuquoc: {
    skyTop: '#0284C7',
    skyBot: '#FED7AA',
    groundTop: '#2DD4BF',
    groundBot: '#134E4A',
    scrimTop: 'rgba(15, 23, 42, 0.12)',
    scrimBot: 'rgba(19, 78, 74, 0.26)',
  },
  hoian: {
    skyTop: '#F59E0B',
    skyBot: '#FEF3C7',
    groundTop: '#D97706',
    groundBot: '#78350F',
    scrimTop: 'rgba(69, 26, 3, 0.18)',
    scrimBot: 'rgba(69, 26, 3, 0.34)',
  },
  sapa: {
    skyTop: '#0284C7',
    skyBot: '#E0F2FE',
    groundTop: '#4ADE80',
    groundBot: '#14532D',
    scrimTop: 'rgba(15, 23, 42, 0.14)',
    scrimBot: 'rgba(20, 83, 45, 0.28)',
  },
  halong: {
    skyTop: '#0EA5E9',
    skyBot: '#CFFAFE',
    groundTop: '#14B8A6',
    groundBot: '#134E4A',
    scrimTop: 'rgba(8, 51, 68, 0.16)',
    scrimBot: 'rgba(19, 78, 74, 0.30)',
  },
  cantho: {
    skyTop: '#0EA5E9',
    skyBot: '#FEF9C3',
    groundTop: '#84CC16',
    groundBot: '#365314',
    scrimTop: 'rgba(15, 23, 42, 0.14)',
    scrimBot: 'rgba(54, 83, 20, 0.28)',
  },
  dalat: {
    skyTop: '#0284C7',
    skyBot: '#E0F2FE',
    groundTop: '#10B981',
    groundBot: '#064E3B',
    scrimTop: 'rgba(15, 23, 42, 0.15)',
    scrimBot: 'rgba(6, 78, 59, 0.30)',
  },
  ninhbinh: {
    skyTop: '#0EA5E9',
    skyBot: '#F0FDF4',
    groundTop: '#22C55E',
    groundBot: '#14532D',
    scrimTop: 'rgba(15, 23, 42, 0.12)',
    scrimBot: 'rgba(20, 83, 45, 0.28)',
  },
  quynhon: {
    skyTop: '#0284C7',
    skyBot: '#BAE6FD',
    groundTop: '#38BDF8',
    groundBot: '#0369A1',
    scrimTop: 'rgba(15, 23, 42, 0.12)',
    scrimBot: 'rgba(3, 105, 161, 0.26)',
  },
  catba: {
    skyTop: '#0369A1',
    skyBot: '#CCFBF1',
    groundTop: '#0D9488',
    groundBot: '#134E4A',
    scrimTop: 'rgba(8, 51, 68, 0.16)',
    scrimBot: 'rgba(19, 78, 74, 0.30)',
  },
  condao: {
    skyTop: '#0284C7',
    skyBot: '#FDE68A',
    groundTop: '#14B8A6',
    groundBot: '#0F766E',
    scrimTop: 'rgba(15, 23, 42, 0.12)',
    scrimBot: 'rgba(15, 118, 110, 0.28)',
  },
  phongnha: {
    skyTop: '#0369A1',
    skyBot: '#DCFCE7',
    groundTop: '#16A34A',
    groundBot: '#14532D',
    scrimTop: 'rgba(15, 23, 42, 0.16)',
    scrimBot: 'rgba(20, 83, 45, 0.32)',
  },
};

export interface BackdropMetrics {
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  trayY: number;
}

export function preloadThemeImages(): Map<string, HTMLImageElement> {
  // Lazy per-theme loading avoids firing 16 competing WebP downloads during initial Splash boot.
  return new Map<string, HTMLImageElement>();
}

function getOrLoadThemeImage(
  theme: string,
  themeImages: Map<string, HTMLImageElement>
): HTMLImageElement | undefined {
  const existing = themeImages.get(theme);
  if (existing) return existing;
  const url = THEME_BG_URLS[theme];
  if (!url) return undefined;
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  themeImages.set(theme, img);
  return img;
}

export function drawThemeParkBackdrop(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: GameState,
  _m: BackdropMetrics,
  themeImages: Map<string, HTMLImageElement>
): void {
  const theme = state.level.bgTheme ?? 'hanoi';
  const pal = THEME_PALETTES[theme] ?? THEME_PALETTES.hanoi;
  const m = _m;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(1, 1, viewW - 2, viewH - 2, 16);
  ctx.clip();

  // Smooth sky-to-ground fallback gradient (zero hard seam while image decodes)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.38, pal.skyBot);
  skyGrad.addColorStop(0.62, pal.groundTop);
  skyGrad.addColorStop(1, pal.groundBot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Full-bleed cover-fit painterly backdrop (loaded lazily per active level theme)
  const bgImg = getOrLoadThemeImage(theme, themeImages);
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const iw = bgImg.naturalWidth;
    const ih = bgImg.naturalHeight;
    const scale = Math.max(viewW / iw, viewH / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const drawX = (viewW - drawW) / 2;
    const drawY = (viewH - drawH) * 0.42;
    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
  }

  // Subtle atmospheric depth vignette so foreground asphalt board & dock pop cleanly
  const vignette = ctx.createLinearGradient(0, 0, 0, viewH);
  vignette.addColorStop(0, pal.scrimTop);
  vignette.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
  vignette.addColorStop(0.68, 'rgba(15, 23, 42, 0.14)');
  vignette.addColorStop(1, pal.scrimBot);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, viewW, viewH);

  // Soft radial focus behind the board to create figure-ground separation without washing out the city
  const focusCx = m.boardX + m.boardW / 2;
  const focusCy = m.boardY + m.boardH / 2;
  const focusRad = Math.max(m.boardW, m.boardH) * 0.85;
  const focus = ctx.createRadialGradient(focusCx, focusCy, focusRad * 0.35, focusCx, focusCy, focusRad);
  focus.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
  focus.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = focus;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.restore();

  // Full-bleed stage canvas — subtle top/bottom edge feather instead of heavy rounded box
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, viewW - 1, viewH - 1, 14);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.stroke();

  // Beveled stone/granite paver architectural terrace supporting the asphalt road grid
  const plazaPad = 13;
  const px = m.boardX - plazaPad;
  const py = m.boardY - plazaPad;
  const pw = m.boardW + plazaPad * 2;
  const ph = m.boardH + plazaPad * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.54)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 22);
  const terraceGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
  terraceGrad.addColorStop(0, '#F1F5F9');
  terraceGrad.addColorStop(0.32, '#CBD5E1');
  terraceGrad.addColorStop(0.75, '#94A3B8');
  terraceGrad.addColorStop(1, '#475569');
  ctx.fillStyle = terraceGrad;
  ctx.fill();
  ctx.restore();

  // Subtle architectural stone paver mortar seams around the perimeter terrace
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 22);
  ctx.clip();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 1;
  const tileStep = 26;
  for (let gx = px + tileStep; gx < px + pw; gx += tileStep) {
    ctx.beginPath();
    ctx.moveTo(gx, py);
    ctx.lineTo(gx, py + ph);
    ctx.stroke();
  }
  for (let gy = py + tileStep; gy < py + ph; gy += tileStep) {
    ctx.beginPath();
    ctx.moveTo(px, gy);
    ctx.lineTo(px + pw, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Inner sunlit top-left bevel highlight + crisp dark rim
  ctx.beginPath();
  ctx.roundRect(px + 1, py + 1, pw - 2, ph - 2, 21);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 22);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.stroke();

  // Crisp exit apron crosswalk strip right beneath the board exit
  const midX = m.boardX + m.boardW / 2;
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.roundRect(midX + i * 16 - 5, m.boardY + m.boardH + 3.5, 10, 5.5, 1.5);
    ctx.fill();
  }
}
