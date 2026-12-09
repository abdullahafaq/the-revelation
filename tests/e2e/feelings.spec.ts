import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// /feelings reads live QF ayahs through `pnpm dev` (.dev.vars); CI runs only check + build (D-014).
// No feeling or Quran wording is typed here: slugs, labels and button names come from content/.
type Copy = {
  feelings: {
    allFeelingsLink: string;
    nextAyahButton: string;
    backToAllButton: string;
    writeAboutAyahButton: string;
    stepCount: string;
  };
};
const { feelings: t } = JSON.parse(
  readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8'),
) as Copy;
const slugs = JSON.parse(
  readFileSync(new URL('../../content/feelings/index.json', import.meta.url), 'utf8'),
) as string[];
const [first = ''] = slugs;
const CARDS = 4; // three ayahs and the dua
const stepText = (n: number) => t.stepCount.replace('{n}', String(n)).replace('{total}', String(CARDS));

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('feelings', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('the grid loads with no accessibility violations and a card opens a feeling', async ({ page }) => {
    test.slow();
    await page.goto('/feelings');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('main a[href^="/feelings/"]')).toHaveCount(slugs.length);
    await axe(page);

    await expect(page.locator(`main a[href="/feelings/${first}"]`)).toHaveAccessibleName(/\S \S/);
    await page.locator(`main a[href="/feelings/${first}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/feelings/${first}$`), { timeout: 20_000 });
    await expect(page.getByRole('progressbar')).toContainText(stepText(1));
  });

  test('a feeling steps through its four cards, with no accessibility violations, and goes back', async ({
    page,
  }) => {
    test.slow();
    await page.goto(`/feelings/${first}`);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('progressbar')).toContainText(stepText(1));
    await axe(page);

    await page.getByRole('button', { name: t.nextAyahButton }).click();
    await expect(page.getByRole('progressbar')).toContainText(stepText(2));

    // The keys turn the card too: right goes on, left goes back.
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('progressbar')).toContainText(stepText(3));
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('progressbar')).toContainText(stepText(2));

    await page.getByRole('button', { name: t.nextAyahButton }).click();
    await page.getByRole('button', { name: t.nextAyahButton }).click();
    await expect(page.getByRole('progressbar')).toContainText(stepText(4));
    await axe(page);

    await page.getByRole('button', { name: t.backToAllButton }).click();
    await expect(page).toHaveURL(/\/feelings$/, { timeout: 20_000 });
  });

  test('"Write about this ayah" opens the reader on that ayah, and Escape returns to the grid', async ({
    page,
  }) => {
    test.slow();
    await page.goto(`/feelings/${first}`);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('link', { name: t.writeAboutAyahButton })).toHaveAttribute(
      'href',
      /^\/quran\/\d+#note-\d+$/,
    );

    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/feelings$/, { timeout: 20_000 });
  });

  test('an unknown feeling is a 404', async ({ request }) => {
    const response = await request.get('/feelings/made-up');
    expect(response.status()).toBe(404);
    expect(response.headers()['cache-control']).toContain('no-store');
  });
});
