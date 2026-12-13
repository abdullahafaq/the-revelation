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

  test('any key skips the opening and remembers it on this device', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Shift');
    await expect(page.locator('[aria-labelledby="landing-hero"]')).toHaveAttribute('data-phase', '9');
    expect(await page.evaluate((key) => localStorage.getItem(key), OPENED)).toBe('1');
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

  test('a saved place turns "Open the app" into a Continue link', async ({ page, isMobile }) => {
    await page.addInitScript(() => {
      const session = { surah: 2, ayah: 255, at: '2026-12-13T10:00:00.000Z' };
      localStorage.setItem('rv:v1:session', JSON.stringify(session));
    });
    await page.goto('/');
    await page.keyboard.press('Shift');
    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
    const nav = page.getByRole('navigation', { name: 'Landing' });
    const resume = nav.getByRole('link', { name: /2:255/ });
    await expect(resume).toBeVisible();
    await expect(resume).toHaveAttribute('href', /^\/quran\/2#.*255$/);
    await expect(nav.getByRole('link', { name: 'Open the app' })).toHaveCount(0);
  });

  test('a device last seen signed in keeps "Open the app", even when the session has ended', async ({
    page,
    isMobile,
  }) => {
    await page.addInitScript(() => {
      const session = { surah: 2, ayah: 255, at: '2026-12-13T10:00:00.000Z' };
      localStorage.setItem('rv:v1:session', JSON.stringify(session));
      localStorage.setItem('rv:v1:account:seen', 'in');
    });
    await page.goto('/');
    // This browser has no session, so the answer clears the flag; the link must not change with it.
    await expect.poll(() => page.evaluate(() => localStorage.getItem('rv:v1:account:seen'))).toBe('out');
    await page.keyboard.press('Shift');
    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
    const nav = page.getByRole('navigation', { name: 'Landing' });
    await expect(nav.getByRole('link', { name: 'Open the app' })).toBeVisible();
    await expect(nav.getByRole('link', { name: /2:255/ })).toHaveCount(0);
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
