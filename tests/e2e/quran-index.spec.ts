import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// The index reads live QF names through `pnpm dev` (.dev.vars); CI runs only check + build (D-014).
async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('Quran index', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('loads with no accessibility violations in all three orders', async ({ page }) => {
    test.slow();
    await page.goto('/quran');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('a[href^="/quran/"]')).toHaveCount(114);
    await axe(page);

    await page.getByRole('radio', { name: /Revelation/ }).click();
    await expect(page).toHaveURL(/order=revelation/);
    await expect(page.locator('main h2').first()).toBeVisible();
    await axe(page);

    await page.getByRole('radio', { name: 'Juz' }).click();
    await expect(page.locator('a[href^="/quran/"]')).toHaveCount(30);
    await axe(page);
  });

  test('search narrows the list and a card opens its surah', async ({ page }) => {
    // Opening the surah renders a live QF page.
    test.slow();
    await page.goto('/quran');
    // The field is controlled: typing before hydration would be thrown away.
    await page.waitForLoadState('networkidle');
    await page.getByRole('searchbox').fill('kahf');
    await expect(page.locator('main a[href^="/quran/"]')).toHaveCount(1);
    await expect(page.getByRole('status').filter({ hasText: /surahs?$/ })).not.toHaveText('114 surahs');
    await page.locator('main a[href="/quran/18"]').click();
    await expect(page).toHaveURL(/\/quran\/18$/, { timeout: 20_000 });
  });

  test('read ticks and Continue come from saved progress', async ({ page }) => {
    test.slow();
    await page.goto('/quran');
    await page.evaluate(() => {
      localStorage.setItem('rv:v1:read', JSON.stringify({ 112: '2026-12-01T10:00:00Z' }));
      localStorage.setItem(
        'rv:v1:session',
        JSON.stringify({ surah: 2, ayah: 200, at: '2026-12-08T10:00:00Z' }),
      );
    });
    await page.goto('/quran?order=juz');
    await expect(page.locator('a[href="/quran/2#ayah-142"]')).toHaveAccessibleName(/CONTINUE/);
    await page.goto('/quran');
    await expect(page.locator('a[href="/quran/112"]')).toHaveAccessibleName(/, read/);
    await expect(page.getByRole('button', { name: 'Not read' })).toBeVisible();
  });

  test('a juz opens the reader at its first ayah', async ({ page }) => {
    await page.goto('/quran?order=juz');
    await page.locator('a[href="/quran/2#ayah-142"]').click();
    // Three pages of verses load before the reader can scroll there.
    await expect(page.locator('#ayah-142')).toBeInViewport({ timeout: 20_000 });
  });
});
