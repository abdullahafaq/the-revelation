import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('Search palette', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('opens with ⌘K/Ctrl+K, passes axe, navigates a named verse key, and returns focus on Esc', async ({
    page,
  }) => {
    test.slow();
    await page.goto('/quran');
    await page.waitForLoadState('networkidle');

    const trigger = page.getByRole('link', { name: /Search/i });
    await trigger.focus();
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Search' });
    await expect(dialog).toBeVisible();
    const input = dialog.getByRole('combobox');
    await expect(input).toBeFocused();
    await axe(page);

    // Esc closes the palette and returns focus to the trigger.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    // Ctrl+K (or Meta+K on macOS) opens it from anywhere.
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
    await expect(dialog).toBeVisible();
    await expect(input).toBeFocused();

    // Named verse key resolves locally and opens the reader at that ayah.
    await input.fill('baqarah 255');
    const firstOption = dialog.getByRole('option').first();
    await expect(firstOption).toContainText(/Al-Baqarah/);
    await expect(firstOption).toContainText(/Ayah 255/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/quran\/2#ayah-255$/, { timeout: 30_000 });
  });

  test('shows QF word matches and keeps local results when QF Search fails', async ({ page }) => {
    test.slow();
    await page.goto('/quran');
    await page.waitForLoadState('networkidle');

    await page.getByRole('link', { name: /Search/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Search' });
    const input = dialog.getByRole('combobox');

    // Word query hits /api/search and shows the "In the Quran" section with ayah matches.
    await input.fill('mercy');
    await expect(dialog.getByText('In the Quran')).toBeVisible({ timeout: 15_000 });
    await expect(dialog.locator('[id^="pal-word-"]').first()).toBeVisible({ timeout: 15_000 });
    await axe(page);

    // No matches shows the empty-state line.
    await input.fill('zzzzxqjv');
    await expect(dialog.getByRole('listbox').getByText(/No matches\./)).toBeVisible({ timeout: 15_000 });

    // When QF Search fails, the error line and Try again appear while local surah matches stay.
    await page.route('**/api/search?*', (route) =>
      route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"upstream"}' }),
    );
    await input.fill('kahf');
    await expect(dialog.getByRole('option').first()).toContainText(/Al-Kahf/);
    await expect(dialog.getByText(/Couldn't search the words right now/)).toBeVisible({ timeout: 10_000 });
    await expect(dialog.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});

test.describe('Search fallback page', () => {
  test('renders /search?q=kahf with no accessibility violations', async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/search?q=kahf');
    await expect(page.getByRole('heading', { level: 1, name: 'Search' })).toBeVisible();
    await expect(page.locator('main a[href="/quran/18"]')).toBeVisible();
    await axe(page);
  });
});

test.describe('Search fallback page (no JS)', () => {
  test.use({ javaScriptEnabled: false });

  test('renders results for /search?q=kahf without JavaScript', async ({ page }) => {
    test.slow();
    await page.goto('/search?q=kahf');
    await expect(page.getByRole('heading', { level: 1, name: 'Search' })).toBeVisible();
    await expect(page.locator('main a[href="/quran/18"]')).toBeVisible();
  });
});
