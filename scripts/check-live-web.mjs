import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { chromium } from '@playwright/test';

const DEFAULT_URLS = [
  'https://bikematch-trafficpuzzle.vercel.app/',
  'https://kaitodeus.github.io/BikeMatch-TrafficPuzzle/',
];

const OUT_DIR = resolve('artifacts/web-check');
mkdirSync(OUT_DIR, { recursive: true });

function parseUrls() {
  const raw = process.env.LIVE_WEB_URLS?.trim();
  if (!raw) return DEFAULT_URLS;
  return raw
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean)
    .map((u) => (u.endsWith('/') ? u : `${u}/`));
}

function isIgnoredExternal(urlOrMsg) {
  return urlOrMsg.includes('supabase.co') || urlOrMsg.includes('fonts.googleapis.com') || urlOrMsg.includes('fonts.gstatic.com');
}

function slugFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  } catch {
    return 'target';
  }
}

async function fetchWithTimeout(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const start = Date.now();
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow' });
    return { res, ttfbMs: Date.now() - start };
  } finally {
    clearTimeout(timer);
  }
}

async function checkTargetAssets(baseUrl, targetReport) {
  const { res, ttfbMs } = await fetchWithTimeout(baseUrl);
  targetReport.httpStatus = res.status;
  targetReport.ttfbMs = ttfbMs;
  if (!res.ok) {
    targetReport.errors.push(`Root URL returned HTTP ${res.status} (${ttfbMs}ms)`);
    return 0;
  }

  let expectedLevels = 0;
  const manifestUrl = new URL('levels/manifest.json', baseUrl).toString();
  const { res: manRes } = await fetchWithTimeout(manifestUrl);
  if (!manRes.ok) {
    targetReport.errors.push(`levels/manifest.json returned HTTP ${manRes.status}`);
  } else {
    const manifest = await manRes.json();
    const files = Array.isArray(manifest?.levels) ? manifest.levels : [];
    expectedLevels = files.length;
    targetReport.levelCount = expectedLevels;
    if (expectedLevels === 0) {
      targetReport.errors.push('levels/manifest.json has 0 levels');
    }
    for (const file of files) {
      const lvUrl = new URL(`levels/${file}`, baseUrl).toString();
      const { res: lvRes } = await fetchWithTimeout(lvUrl);
      if (!lvRes.ok) {
        targetReport.errors.push(`levels/${file} returned HTTP ${lvRes.status}`);
      } else {
        const parsed = await lvRes.json();
        if (!Array.isArray(parsed?.bikes) || parsed.bikes.length === 0) {
          targetReport.errors.push(`levels/${file} has invalid/empty bikes array`);
        }
      }
    }
  }

  for (const rel of ['assets/spritesheet/atlas.json', 'assets/spritesheet/vehicles.png']) {
    const assetUrl = new URL(rel, baseUrl).toString();
    const { res: aRes } = await fetchWithTimeout(assetUrl);
    if (!aRes.ok) {
      targetReport.errors.push(`${rel} returned HTTP ${aRes.status}`);
    }
  }

  return expectedLevels;
}

async function checkTargetBrowser(browser, baseUrl, expectedLevels, targetReport) {
  const slug = slugFromUrl(baseUrl);

  // 1. Desktop 1280x720 flow: Splash -> Home -> Journey -> Level 1 Play & Win -> BIKE MATCH! -> Modal
  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await desktopCtx.newPage();
  const attachErrorListeners = (p, label) => {
    p.on('pageerror', (err) => targetReport.errors.push(`[${label} pageerror] ${err.message}`));
    p.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const locUrl = msg.location()?.url ?? '';
      const text = msg.text();
      if (!isIgnoredExternal(text) && !isIgnoredExternal(locUrl)) {
        targetReport.errors.push(`[${label} console.error] ${text}`);
      }
    });
    p.on('response', (res) => {
      if (res.status() >= 400 && !isIgnoredExternal(res.url())) {
        targetReport.errors.push(`[${label} HTTP ${res.status()}] ${res.url()}`);
      }
    });
  };

  try {
    attachErrorListeners(page, 'desktop');
    await page.addInitScript(() => localStorage.clear());
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

    const btnPlay = page.locator('#btn-home-play');
    await btnPlay.waitFor({ state: 'visible', timeout: 35000 });
    const playLabel = (await page.locator('#home-play-label').textContent())?.trim();
    if (playLabel !== 'Level 1') {
      targetReport.errors.push(`Expected #home-play-label "Level 1", got "${playLabel}"`);
    }

    const canvasBox = await page.locator('#home-3d-canvas').boundingBox();
    if (!canvasBox || canvasBox.width < 100 || canvasBox.height < 100) {
      targetReport.errors.push(`#home-3d-canvas bounding box invalid: ${JSON.stringify(canvasBox)}`);
    }

    await page.screenshot({ path: resolve(OUT_DIR, `${slug}-desktop-home.png`) });

    // Journey progression lock check
    await page.locator('#home-3d-canvas').click({ force: true });
    const journeyScreen = page.locator('[data-screen="journey"]');
    await journeyScreen.waitFor({ state: 'visible', timeout: 5000 });
    const cardCount = await page.locator('#journey-list .journey-stop-card').count();
    targetReport.journeyCardCount = cardCount;
    if (expectedLevels > 0 && cardCount !== expectedLevels) {
      targetReport.errors.push(`Journey card count mismatch: expected ${expectedLevels}, got ${cardCount}`);
    }
    if (cardCount >= 2) {
      const card2Class = (await page.locator('#journey-list .journey-stop-card').nth(1).getAttribute('class')) ?? '';
      if (!card2Class.includes('is-locked')) {
        targetReport.errors.push('Level 2 card should be locked on a fresh save');
      }
    }
    await page.locator('#btn-close-journey').click({ force: true });
    await page.waitForTimeout(380);
    await btnPlay.waitFor({ state: 'visible', timeout: 5000 });

    // Level 1 playable win progression check
    await btnPlay.click({ force: true });
    const gameCanvas = page.locator('#game-canvas');
    // Retry clicking Play once if a CSS screen-slide animation absorbed the first tap
    if (!(await gameCanvas.isVisible().catch(() => false))) {
      await page.waitForTimeout(450);
      if (!(await gameCanvas.isVisible().catch(() => false)) && (await btnPlay.isVisible().catch(() => false))) {
        await btnPlay.click({ force: true });
      }
    }
    const gotItBtn = page.getByRole('button', { name: /Got It/i });
    const dismissTutorial = async () => {
      if (await gotItBtn.isVisible().catch(() => false)) {
        await gotItBtn.click({ force: true });
        await page.waitForTimeout(200);
      }
    };
    await gotItBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    await dismissTutorial();

    await gameCanvas.waitFor({ state: 'visible', timeout: 12000 });
    const box = await gameCanvas.boundingBox();
    if (!box || box.width < 200 || box.height < 200) {
      throw new Error(`#game-canvas bounding box invalid: ${JSON.stringify(box)}`);
    }

    const cols = [0.24, 0.41, 0.59, 0.76];
    const rows = [0.48, 0.31, 0.15];
    for (const r of rows) {
      for (const c of cols) {
        if (await page.locator('#win-celebration-overlay').isVisible().catch(() => false)) break;
        if (await page.locator('#overlay').isVisible().catch(() => false)) break;
        await dismissTutorial();
        await page.mouse.click(box.x + box.width * c, box.y + box.height * r);
        await page.waitForTimeout(300);
      }
    }
    // Safety tap for top-row center bike (col 2, row 0) if rendering timing shifted slightly
    if (
      !(await page.locator('#win-celebration-overlay').isVisible().catch(() => false)) &&
      !(await page.locator('#overlay').isVisible().catch(() => false))
    ) {
      for (const ry of [0.14, 0.17, 0.12]) {
        if (await page.locator('#win-celebration-overlay').isVisible().catch(() => false)) break;
        await page.mouse.click(box.x + box.width * 0.59, box.y + box.height * ry);
        await page.waitForTimeout(300);
      }
    }

    await Promise.race([
      page.locator('#win-celebration-overlay').waitFor({ state: 'visible', timeout: 6000 }),
      page.locator('#overlay').waitFor({ state: 'visible', timeout: 6000 }),
    ]);
    await page.locator('#overlay').waitFor({ state: 'visible', timeout: 7000 });
    const overlayTitle = (await page.locator('#overlay-title').textContent())?.trim();
    if (overlayTitle !== 'Level 1 Complete!') {
      targetReport.errors.push(`Expected "Level 1 Complete!" modal, got "${overlayTitle}"`);
    }
    targetReport.level1WinVerified = true;
  } catch (err) {
    targetReport.errors.push(`[desktop flow] ${err instanceof Error ? err.message : String(err)}`);
    await page.screenshot({ path: resolve(OUT_DIR, `${slug}-desktop-failure.png`) }).catch(() => {});
  } finally {
    await desktopCtx.close();
  }

  // 2. Mobile 390x844 layout & HUD clipping check
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();
  try {
    attachErrorListeners(mPage, 'mobile');
    await mPage.addInitScript(() => localStorage.clear());
    await mPage.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await mPage.locator('#btn-home-play').waitFor({ state: 'visible', timeout: 35000 });
    await mPage.waitForTimeout(350);

    const gearBox = await mPage.locator('.screen-home [data-open-settings]').boundingBox();
    if (!gearBox || gearBox.x + gearBox.width > 390.5) {
      targetReport.errors.push(`[mobile HUD] Settings button clipped outside 390px viewport: ${JSON.stringify(gearBox)}`);
    } else {
      targetReport.mobileHudOk = true;
    }
    await mPage.screenshot({ path: resolve(OUT_DIR, `${slug}-mobile-home.png`) });
  } catch (err) {
    targetReport.errors.push(`[mobile flow] ${err instanceof Error ? err.message : String(err)}`);
    await mPage.screenshot({ path: resolve(OUT_DIR, `${slug}-mobile-failure.png`) }).catch(() => {});
  } finally {
    await mobileCtx.close();
  }
}

async function main() {
  const startedAt = Date.now();
  const urls = parseUrls();
  const targets = [];

  const browser = await chromium.launch();
  try {
    for (const url of urls) {
      const targetReport = {
        url,
        httpStatus: null,
        ttfbMs: null,
        levelCount: 0,
        journeyCardCount: 0,
        level1WinVerified: false,
        mobileHudOk: false,
        errors: [],
      };
      try {
        const expectedLevels = await checkTargetAssets(url, targetReport);
        if (targetReport.httpStatus === 200) {
          await checkTargetBrowser(browser, url, expectedLevels, targetReport);
        }
      } catch (err) {
        targetReport.errors.push(`[unexpected] ${err instanceof Error ? err.message : String(err)}`);
      }
      targets.push(targetReport);
    }
  } finally {
    await browser.close();
  }

  const failures = targets.flatMap((t) => t.errors.map((e) => `${t.url} — ${e}`));
  const report = {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    targets,
    failures,
  };

  writeFileSync(resolve(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log(`Web Progress Check finished in ${report.durationMs}ms — ok=${report.ok}`);
  for (const t of targets) {
    console.log(
      `- ${t.url} | HTTP=${t.httpStatus} (${t.ttfbMs}ms) | levels=${t.levelCount}/${t.journeyCardCount} | winL1=${t.level1WinVerified} | mobileHud=${t.mobileHudOk} | errors=${t.errors.length}`
    );
    for (const e of t.errors) console.error(`  ERROR: ${e}`);
  }

  if (!report.ok) {
    process.exitCode = 1;
  }
}

main();
