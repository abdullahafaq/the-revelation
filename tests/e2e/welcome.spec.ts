import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// Copy is read from the content file, never typed here, so editing it never breaks a test.
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as {
  onboarding: Record<'startsAria' | 'storyTitle' | 'mushafTitle' | 'skipButton' | 'tipAria', string>;
  landing: Record<'finalCta', string>;
};
const t = copy.onboarding;

const PREFS = 'rv:v1:prefs';
const WELCOMED = 'rv:v1:welcomed';

async function openWelcome(page: Page, path = '/welcome') {
  await page.goto(path);
  // The starts are plain links until hydration; the choice's pref is set only once it is live.
  await expect(page.locator('[data-ready]')).toBeAttached();
}

function start(page: Page, title: string) {
  return page.getByRole('list', { name: t.startsAria }).getByRole('link', { name: new RegExp(title) });
}

async function roadOrder(page: Page): Promise<unknown> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').roadOrder, PREFS);
}

/** The landing page's last "Open the app" (the final call to action, after the nav's). */
function openApp(page: Page) {
  return page.getByRole('link', { name: copy.landing.finalCta, exact: true }).last();
}

test.describe('welcome', () => {
  test.beforeEach(async ({ page }) => {
    // The landing's scroll reveals start hidden; reduced motion shows them settled.
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('a first visit opens the app through /welcome', async ({ page }) => {
    await page.goto('/');
    await expect(openApp(page)).toHaveAttribute('href', '/welcome');
    await openApp(page).click();
    // The dev server compiles /welcome on its first visit, which can take a few seconds.
    await expect(page).toHaveURL(/\/welcome$/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('"Follow the story" opens Al-Alaq in revelation order', async ({ page }) => {
    await openWelcome(page);
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ roadOrder: 'juz' })), PREFS);
    await start(page, t.storyTitle).click();
    await expect(page).toHaveURL(/\/quran\/96$/);
    expect(await roadOrder(page)).toBe('rev');
  });

  test('"Read in mushaf order" opens Al-Fatihah, and the landing stops offering /welcome', async ({
    page,
  }) => {
    await openWelcome(page);
    await start(page, t.mushafTitle).click();
    await expect(page).toHaveURL(/\/quran\/1$/);
    expect(await roadOrder(page)).toBe('juz');

    await page.goto('/');
    await expect(openApp(page)).toHaveAttribute('href', '/today');
  });

  test('Skip goes to Today and counts as welcomed', async ({ page }) => {
    await openWelcome(page);
    await page.getByRole('link', { name: t.skipButton }).click();
    await expect(page).toHaveURL(/\/today$/);
    expect(await page.evaluate((key) => localStorage.getItem(key), WELCOMED)).toBe('1');

    await page.goto('/');
    await expect(openApp(page)).toHaveAttribute('href', '/today');
  });

  test('a deep link is never interrupted', async ({ page }) => {
    await page.goto('/quran/2');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/quran\/2$/);
  });

  test('has no accessibility violations', async ({ page }) => {
    await openWelcome(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('fits one screen at 1440 × 900 and 390 × 844', async ({ page }) => {
    await openWelcome(page);
    const { scroll, height, scrollWidth, width } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollHeight,
      height: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      width: window.innerWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(height);
    expect(scrollWidth).toBeLessThanOrEqual(width);
  });

  test('key 1 picks "Follow the story"', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Keyboard shortcuts are tested at desktop width.');
    await openWelcome(page);
    await page.keyboard.press('1');
    await expect(page).toHaveURL(/\/quran\/96$/);
    expect(await roadOrder(page)).toBe('rev');
  });

  test('the coach tip shows once after a start, and closes with Escape', async ({ page }) => {
    await openWelcome(page);
    await start(page, t.storyTitle).click();
    await expect(page).toHaveURL(/\/quran\/96$/);
    const tip = page.getByRole('complementary', { name: t.tipAria });
    // A first visit may open the surah's Moment first; Escape closes it and leaves the tip.
    const moment = page.locator('dialog[open]');
    await expect(tip.or(moment)).toBeVisible();
    if (await moment.isVisible()) {
      await page.keyboard.press('Escape');
      await expect(moment).toHaveCount(0);
    }
    await expect(tip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tip).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(tip).toHaveCount(0);
  });

  test('a direct visit to a surah shows no coach tip', async ({ page }) => {
    await page.goto('/quran/96');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('complementary', { name: t.tipAria })).toHaveCount(0);
  });

  test('?preview=ramadan shows the Ramadan line', async ({ page }) => {
    await openWelcome(page, '/welcome?preview=ramadan');
    await expect(page.locator('[data-lead]')).toHaveAttribute('data-lead', 'ramadan');
  });

  test('the sitemap leaves /welcome out', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).not.toContain('/welcome<');
  });
});
