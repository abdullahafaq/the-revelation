import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const OPENED = 'rv-land-opened';

test.describe('landing page', () => {
  test('opens, settles and has no accessibility violations', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('[aria-labelledby="landing-hero"]');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10_000 });
    await expect(hero).toHaveAttribute('data-phase', '9', { timeout: 10_000 });
    await expect(page.getByRole('contentinfo')).toBeAttached();
    // Scroll-driven reveals start hidden until each section is reached; axe needs the settled page.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('the pinned 23 years has no accessibility violations', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Shift');
    await page.locator('#years').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2));
    await expect(page.getByRole('button', { name: /showing/ })).toBeVisible();
    const results = await new AxeBuilder({ page }).include('#years').analyze();
    expect(results.violations).toEqual([]);
  });

  test('any key skips the opening and remembers it for the visit', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Shift');
    await expect(page.locator('[aria-labelledby="landing-hero"]')).toHaveAttribute('data-phase', '9');
    expect(await page.evaluate((key) => sessionStorage.getItem(key), OPENED)).toBe('1');
  });

  test('reduced motion shows the still with no video', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const hero = page.locator('[aria-labelledby="landing-hero"]');
    await expect(hero).toHaveAttribute('data-phase', '9');
    await expect(page.locator('video')).toHaveCount(0);
    await expect(hero.getByRole('img', { name: /al-wahy/i })).toBeVisible();
  });

  test('the pause control pauses the animation and there is no video', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Tested at desktop width.');
    await page.goto('/');
    await expect(page.locator('video')).toHaveCount(0);
    await page.getByRole('button', { name: /pause the animation/i }).click();
    await expect(page.getByRole('button', { name: /play the animation/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('"How it works" goes to what\'s inside', async ({ page, isMobile }) => {
    await page.goto('/');
    await page.keyboard.press('Shift');
    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: 'How it works' }).first().click();
    await expect(page).toHaveURL(/#inside$/);
    await expect(page.getByRole('heading', { level: 2, name: /twenty-three years/i })).toBeInViewport();
  });
});
