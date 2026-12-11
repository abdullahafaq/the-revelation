import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('across', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('renders Calls, Themes, and Openings tabs with no axe violations at 1440 and 390', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/across');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Calls' })).toHaveAttribute('aria-selected', 'true');
    await axe(page);

    await page.getByRole('tab', { name: 'Themes' }).click();
    await expect(page).toHaveURL(/tab=themes/);
    await axe(page);

    await page.getByRole('tab', { name: 'Openings' }).click();
    await expect(page).toHaveURL(/tab=openings/);
    await axe(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await axe(page);
  });
});
