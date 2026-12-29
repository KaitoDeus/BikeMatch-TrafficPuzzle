import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const manifest = JSON.parse(readFileSync('public/levels/manifest.json', 'utf8')) as {
  levels: string[];
};

test.describe('Bike Match – Main Player Flow E2E', () => {
  test('Splash -> Home -> Journey Locks -> Garage Inline SVGs -> Win Level 1 -> 2s BIKE MATCH! -> Coin Modal', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        const url = msg.location()?.url ?? '';
        // Ignore optional remote Supabase storage bucket 400s when bucket is unconfigured
        if (!text.includes('supabase.co') && !url.includes('supabase.co')) {
          consoleErrors.push(text);
        }
      }
    });

    // Clear storage so we always test a clean Level 1 start
    await page.addInitScript(() => {
      localStorage.clear();
    });

    await page.goto('/');

    // 1. Wait for Splash to finish and Home Play button to appear
    const btnPlay = page.locator('#btn-home-play');
    await expect(btnPlay).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#home-play-label')).toHaveText('Level 1');

    // Skin arrows hidden/disabled when only 1 starter skin is unlocked
    await expect(page.locator('#btn-prev-scooter')).toBeDisabled();
    await expect(page.locator('#btn-next-scooter')).toBeDisabled();

    // 2. Open Vietnam Journey by tapping the 3D scooter canvas on Home
    await page.locator('#home-3d-canvas').click();
    const journeyScreen = page.locator('[data-screen="journey"]');
    await expect(journeyScreen).toHaveClass(/is-active/);

    // Verify Level 1 unlocked and remaining levels locked, NO Level Editor
    await expect(page.locator('#btn-open-editor')).toHaveCount(0);
    const journeyCards = page.locator('#journey-list .journey-stop-card');
    await expect(journeyCards).toHaveCount(manifest.levels.length);
    await expect(journeyCards.nth(0).locator('button[data-play-stop]')).toBeEnabled();
    await expect(journeyCards.nth(1)).toHaveClass(/is-locked/);

    await page.locator('#btn-close-journey').click();

    // 3. Check Profile & Customize dialog
    await page.locator('#btn-open-profile').click();
    await expect(page.locator('#profile-cloud-bar')).toContainText('Guest Account');
    await expect(page.locator('#btn-link-google')).toBeVisible();
    await expect(page.locator('#btn-link-facebook')).toHaveCount(0);

    await page.locator('#btn-profile-edit-name').click();
    await expect(page.locator('#profile-pencil-dialog')).toContainText('Customize Profile');
    await page.locator('#btn-choice-cancel').click();
    await page.locator('#btn-close-profile-modal').click();

    // 3.5 Check Bike Collection (Garage) tab opens cleanly (Level 6 gate on fresh save)
    await page.locator('.game-screen[data-screen="home"] .bottom-tab-btn', { hasText: 'Garage' }).click();
    await expect(page.locator('.game-screen[data-screen="collection"]')).toHaveClass(/is-active/);
    await page.locator('.game-screen[data-screen="collection"] .bottom-tab-btn', { hasText: 'Home' }).click();
    await expect(btnPlay).toBeVisible();

    // 4. Launch Level 1 Gameplay, dismiss any Tutorial modal, then clear all 9 bikes
    await btnPlay.click({ force: true });
    const gotItBtn = page.getByRole('button', { name: /Got It/i });
    const dismissTutorialIfOpen = async (): Promise<void> => {
      if (await gotItBtn.isVisible().catch(() => false)) {
        await gotItBtn.click({ force: true });
        await page.waitForTimeout(250);
      }
    };
    await gotItBtn.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {});
    await dismissTutorialIfOpen();

    const canvas = page.locator('#game-canvas');
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    const { x, y, width, height } = box!;

    // Level 1 is a 4x4 grid with 9 bikes in rows 2 (y~0.49), 1 (y~0.37), and col 2 row 0 (y~0.25).
    const cols = [0.20, 0.39, 0.59, 0.79];
    const rows = [0.49, 0.37, 0.25];
    for (const r of rows) {
      for (const c of cols) {
        if (await page.locator('#win-celebration-overlay').isVisible()) break;
        await dismissTutorialIfOpen();
        await page.mouse.click(x + width * c, y + height * r);
        await page.waitForTimeout(260);
      }
    }

    // 5. Verify 2-second BIKE MATCH! celebration screen with inline SVG bikes
    const celebration = page.locator('#win-celebration-overlay');
    await expect(celebration).toBeVisible({ timeout: 5_000 });
    await expect(celebration.locator('.win-match-title')).toHaveText('BIKE MATCH!');
    await expect(celebration.locator('.win-parade-bike svg')).toHaveCount(6);
    await expect(celebration.locator('.win-parade-bike img')).toHaveCount(0);

    // 6. Verify auto-transition (~2s) to Coin Reward Modal without arrow on Next Level
    const overlay = page.locator('#overlay');
    await expect(overlay).toBeVisible({ timeout: 6_000 });
    await expect(page.locator('#overlay-title')).toHaveText('Level 1 Complete!');
    await expect(page.locator('#btn-overlay-primary')).toHaveText('Next Level');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
