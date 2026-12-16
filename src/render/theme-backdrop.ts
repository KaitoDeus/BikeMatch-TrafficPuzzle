import type { GameState } from '../core/types.ts';
import hanoiBgUrl from '../assets/home-city-skyline.svg';
import danangBgUrl from '../assets/home-bg-danang.svg';
import hueBgUrl from '../assets/home-bg-hue.svg';
import nhatrangBgUrl from '../assets/home-bg-nhatrang.svg';
import hcmcBgUrl from '../assets/home-bg-hcmc.svg';

const THEME_BG_URLS: Record<string, string> = {
  hanoi: hanoiBgUrl,
  danang: danangBgUrl,
  hue: hueBgUrl,
  nhatrang: nhatrangBgUrl,
  hcmc: hcmcBgUrl,
};

const THEME_PALETTES: Record<
  string,
  { skyTop: string; skyBot: string; groundTop: string; groundBot: string }
> = {
  hanoi: { skyTop: '#0284C7', skyBot: '#BAE6FD', groundTop: '#059669', groundBot: '#065F46' },
  danang: { skyTop: '#0284C7', skyBot: '#BAE6FD', groundTop: '#0EA5E9', groundBot: '#0369A1' },
  hue: { skyTop: '#0EA5E9', skyBot: '#E0F2FE', groundTop: '#16A34A', groundBot: '#0284C7' },
  nhatrang: { skyTop: '#0284C7', skyBot: '#BAE6FD', groundTop: '#FDE68A', groundBot: '#F59E0B' },
  hcmc: { skyTop: '#0284C7', skyBot: '#BAE6FD', groundTop: '#3B82F6', groundBot: '#1E3A8A' },
};

export interface BackdropMetrics {
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  trayY: number;
}

export function preloadThemeImages(): Map<string, HTMLImageElement> {
  const images = new Map<string, HTMLImageElement>();
  for (const [themeId, url] of Object.entries(THEME_BG_URLS)) {
    const img = new Image();
    img.src = url;
    images.set(themeId, img);
  }
  return images;
}

export function drawThemeParkBackdrop(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: GameState,
  m: BackdropMetrics,
  themeImages: Map<string, HTMLImageElement>
): void {
  const theme = state.level.bgTheme ?? 'hanoi';
  const pal = THEME_PALETTES[theme] ?? THEME_PALETTES.hanoi;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, viewW - 3, viewH - 3, 16);
  ctx.clip();

  const horizonY = Math.max(m.boardY + 120, viewH * 0.42);
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, horizonY);

  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, viewH);
  groundGrad.addColorStop(0, pal.groundTop);
  groundGrad.addColorStop(1, pal.groundBot);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, viewW, viewH - horizonY);

  const bgImg = themeImages.get(theme);
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const targetH = (viewW * 420) / 600;
    const drawY = Math.min(0, m.boardY - targetH * 0.52);
    ctx.drawImage(bgImg, 0, drawY, viewW, targetH);
  }

  const botTop = m.boardY + m.boardH + 14;
  const botH = Math.max(0, m.trayY - botTop - 8);
  if (botH >= 18) {
    if (theme === 'hanoi' || theme === 'danang' || theme === 'hue' || theme === 'hcmc') {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const [rx, ry, len] of [
        [36, botTop + botH * 0.38, 52],
        [viewW * 0.44, botTop + botH * 0.56, 64],
        [viewW - 104, botTop + botH * 0.34, 54],
      ]) {
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + len, ry);
        ctx.stroke();
      }
    }
    if (theme === 'hanoi' || theme === 'hue' || theme === 'nhatrang') {
      ctx.fillStyle = theme === 'nhatrang' ? '#16A34A' : '#15803D';
      for (const lx of [28, viewW - 28]) {
        ctx.beginPath();
        ctx.arc(lx, botTop + botH * 0.72, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, viewW - 3, viewH - 3, 16);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#231F3E';
  ctx.stroke();

  const plazaPad = 12;
  ctx.beginPath();
  ctx.roundRect(
    m.boardX - plazaPad,
    m.boardY - plazaPad,
    m.boardW + plazaPad * 2,
    m.boardH + plazaPad * 2,
    24
  );
  ctx.fillStyle = '#FFF6DF';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#231F3E';
  ctx.stroke();

  const midX = m.boardX + m.boardW / 2;
  ctx.fillStyle = '#FFFFFF';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.roundRect(midX + i * 13 - 4, m.boardY + m.boardH + 4, 8, 5, 2);
    ctx.fill();
  }
}
