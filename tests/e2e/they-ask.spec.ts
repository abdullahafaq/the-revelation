import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

type TheyAskJson = { questions: { id: string; verses: string[] }[] };
type Copy = {
  theyAsk: { readTafsir: string };
};

const theyAsk = JSON.parse(
  readFileSync(new URL('../../content/they-ask.json', import.meta.url), 'utf8'),
) as TheyAskJson;
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as Copy;

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('they-ask', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('loads with all cards, verses, and no accessibility violations at 1440 and 390', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/they-ask');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('main article')).toHaveCount(theyAsk.questions.length);

    const firstCard = page.locator('main article').first();
    await expect(firstCard.locator('[lang="ar"]').first()).toBeVisible();
    await axe(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await axe(page);
  });

  test('"Read the tafsir" opens the reader Tafsir sheet on that ayah', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/they-ask');
    const firstCard = page.locator('main article').first();
    const tafsirLink = firstCard.getByRole('link', { name: new RegExp(copy.theyAsk.readTafsir) });
    await expect(tafsirLink).toHaveAttribute('href', /^\/quran\/\d+#tafsir-\d+$/);

    await tafsirLink.click();
    await expect(page).toHaveURL(/\/quran\/\d+#tafsir-\d+$/, { timeout: 20_000 });
    const tafsirTab = page.locator('[role="tab"][data-value="tafsir"]');
    await expect(tafsirTab).toBeVisible({ timeout: 20_000 });
    await expect(tafsirTab).toHaveAttribute('aria-selected', 'true');
  });

  test('on a phone one question is open at a time, and a link opens its own', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/they-ask');
    const cards = page.locator('main article');
    const toggles = cards.locator('button[aria-controls]');
    await expect(toggles.first()).toHaveAttribute('aria-expanded', 'true');

    await toggles.nth(3).click();
    await expect(toggles.nth(3)).toHaveAttribute('aria-expanded', 'true');
    await expect(cards.locator('button[aria-expanded="true"]')).toHaveCount(1);
    await expect(cards.nth(3).getByRole('heading')).toBeInViewport();
    await expect(cards.nth(3).locator('[lang="ar"]').first()).toBeVisible();
    await expect(cards.first().locator('[lang="ar"]').first()).toBeHidden();
    await axe(page);

    const linked = theyAsk.questions[8]?.id;
    await page.goto('/explore');
    await page.goto(`/they-ask#${linked}`);
    await expect(page.locator(`article[id="${linked}"] button[aria-controls]`)).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(page.locator(`article[id="${linked}"]`).getByRole('heading')).toBeInViewport();
  });
});
