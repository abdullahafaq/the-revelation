import { expect, test } from '@playwright/test';

test('an unknown page shows the not-found state', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('link', { name: /home/i })).toBeVisible();
});
