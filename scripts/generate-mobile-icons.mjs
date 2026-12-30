import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SVG = readFileSync(resolve(ROOT, 'public/favicon.svg'), 'utf8');

// Simple monochrome scooter silhouette for Android status-bar notification icon (white on transparent)
const NOTIF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="#ffffff">
  <circle cx="18" cy="46" r="8"/>
  <circle cx="46" cy="46" r="8"/>
  <path d="M16 44 L22 24 H34 L31 18 H26 V14 H36 L40 24 L48 26 C52 27 54 31 54 36 V42 H48 C48 37 44 34 39 34 C34 34 31 37 31 42 H24 C24 39 22 36 18 36 Z"/>
  <rect x="44" y="16" width="10" height="8" rx="2"/>
</svg>`;

async function renderSvgToPng(page, svgMarkup, size, outPath, bgHex = null) {
  mkdirSync(dirname(outPath), { recursive: true });
  await page.setViewportSize({ width: size, height: size });
  const bg = bgHex ? `background:${bgHex};` : 'background:transparent;';
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;${bg}display:flex;align-items:center;justify-content:center;}svg{width:${size}px;height:${size}px;display:block;}</style></head><body>${svgMarkup}</body></html>`
  );
  const buf = await page.screenshot({ omitBackground: !bgHex, type: 'png' });
  writeFileSync(outPath, buf);
}

async function renderPaddedForeground(page, svgMarkup, size, outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  const inner = Math.round(size * 0.68);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;}svg{width:${inner}px;height:${inner}px;display:block;}</style></head><body>${svgMarkup}</body></html>`
  );
  const buf = await page.screenshot({ omitBackground: true, type: 'png' });
  writeFileSync(outPath, buf);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });

    // PWA PNG icons
    await renderSvgToPng(page, SVG, 192, resolve(ROOT, 'public/icons/icon-192.png'));
    await renderSvgToPng(page, SVG, 512, resolve(ROOT, 'public/icons/icon-512.png'));
    await renderSvgToPng(page, SVG, 180, resolve(ROOT, 'public/icons/apple-touch-icon.png'), '#0f172a');

    // Android launcher icons across all 5 mipmap densities
    const densities = [
      ['mdpi', 48, 108],
      ['hdpi', 72, 162],
      ['xhdpi', 96, 216],
      ['xxhdpi', 144, 324],
      ['xxxhdpi', 192, 432],
    ];
    for (const [name, px, fgPx] of densities) {
      const dir = resolve(ROOT, `android/app/src/main/res/mipmap-${name}`);
      await renderSvgToPng(page, SVG, px, resolve(dir, 'ic_launcher.png'));
      await renderSvgToPng(page, SVG, px, resolve(dir, 'ic_launcher_round.png'));
      await renderPaddedForeground(page, SVG, fgPx, resolve(dir, 'ic_launcher_foreground.png'));
    }

    // Android monochrome status-bar notification icon (LocalNotifications smallIcon)
    await renderSvgToPng(
      page,
      NOTIF_SVG,
      96,
      resolve(ROOT, 'android/app/src/main/res/drawable/ic_stat_bike.png')
    );

    // iOS App Store 1024x1024 opaque icon (no alpha channel)
    await renderSvgToPng(
      page,
      SVG,
      1024,
      resolve(ROOT, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'),
      '#0f172a'
    );

    console.log('Generated PWA, Android (5 densities + notification), and iOS 1024x1024 icons.');
  } finally {
    await browser.close();
  }
}

void main();
