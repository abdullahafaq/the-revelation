import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('styleguide', () => {
  test('loads, is noindex and has no accessibility violations', async ({ page }) => {
    const response = await page.goto('/styleguide');
    expect(response?.headers()['x-robots-tag']).toContain('noindex');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('the sheet opens from the keyboard, closes on Escape and returns focus', async ({ page }) => {
    await page.goto('/styleguide');
    const opener = page.getByRole('button', { name: 'Open sheet' });
    await opener.focus();
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
  });
});
