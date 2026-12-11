import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('questions', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('renders quiet deck and grid toggle with no axe violations at 1440 and 390', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/questions');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('main article [lang="ar"]')).toBeVisible();
    await axe(page);

    await page.getByRole('button', { name: 'Next question' }).click();
    await expect(page.getByText(/^2 of /)).toBeVisible();

    await page.getByRole('tab', { name: /^All / }).click();
    await axe(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await axe(page);
  });
});
