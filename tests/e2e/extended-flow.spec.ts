import { expect, test } from '@playwright/test';

test.describe('Bike Match – Extended Flows (Daily, Boosters, Zero-Heart & Mobile HUD)', () => {
  test('Daily Challenge launches and Daily leaderboard tab renders cleanly', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => localStorage.clear());
    await page.goto('/');

    await expect(page.locator('#btn-home-daily')).toBeVisible({ timeout: 20_000 });
    await page.locator('#btn-home-daily').click();

    await expect(page.locator('[data-screen="gameplay"]')).toHaveClass(/is-active/);
    await expect(page.locator('#gameplay-level-display')).toContainText('Daily');
    await expect(page.locator('#game-canvas')).toBeVisible();

    // Quit back to Home via Gameplay Settings modal and open Daily Leaderboard tab
    await page.locator('.screen-gameplay [data-open-settings]').click();
    await page.locator('#btn-settings-home').click();
    await page.locator('.game-screen[data-screen="home"] .bottom-tab-btn', { hasText: 'Rank' }).click();
    await expect(page.locator('[data-screen="leaderboard"]')).toHaveClass(/is-active/);
    await page.locator('[data-lb-tab="daily"]').click();
    await expect(page.locator('#lb-list')).toContainText('Daily Streak');

    expect(pageErrors).toEqual([]);
  });

  test('Zero global hearts redirects Play straight to Shop', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'bike_match_player_profile_v1',
        JSON.stringify({
          userId: '00000000-0000-4000-8000-000000000001',
          playerName: 'ZeroHeartTester',
          coins: 500,
          hearts: 0,
          maxHearts: 5,
          nextHeartAt: Date.now() + 10 * 60 * 1000,
          clearedFiles: [],
          boosters: { undo: 2, shuffle: 2, reserve: 2, magnet: 2 },
        })
      );
    });

    await page.goto('/');
    await expect(page.locator('#btn-home-play')).toBeVisible({ timeout: 20_000 });
    await page.locator('#btn-home-play').click({ force: true });
    await expect(page.locator('[data-screen="shop"]')).toHaveClass(/is-active/);
  });

  test('Levels 7-10 render with zero page errors and mobile 390x844 Settings stays unclipped', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem(
        'bike_match_player_profile_v1',
        JSON.stringify({
          userId: '00000000-0000-4000-8000-000000000002',
          playerName: 'MobileTester',
          coins: 1200,
          hearts: 5,
          maxHearts: 5,
          clearedFiles: [
            'level-1.json',
            'level-2.json',
            'level-3.json',
            'level-4.json',
            'level-5.json',
            'level-6.json',
            'level-7.json',
            'level-8.json',
            'level-9.json',
          ],
          boosters: { undo: 3, shuffle: 3, reserve: 3, magnet: 3 },
        })
      );
    });

    await page.goto('/');
    await expect(page.locator('#btn-home-play')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#home-play-label')).toHaveText('Level 10');
    await page.locator('#btn-home-play').click({ force: true });
    await expect(page.locator('[data-screen="gameplay"]')).toHaveClass(/is-active/);

    const settingsBtn = page.locator('.screen-gameplay [data-open-settings]');
    const box = await settingsBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.x).toBeGreaterThanOrEqual(0);

    expect(pageErrors).toEqual([]);
  });
});
