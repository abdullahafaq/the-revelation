import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

type Copy = {
  nav: { recite: string };
  recite: {
    findMicAria: string;
    practiseTitle: string;
    mushafCardTitle: string;
    pickerSearchLabel: string;
    pickerFromLabel: string;
    pickerToLabel: string;
    mushafPractisePage: string;
  };
  practise: {
    title: string;
    startLabel: string;
    byJuz: string;
    byPage: string;
    methodLearn: string;
    repeatsLabel: string;
  };
};

const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as Copy;

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

/** Whether the mushaf's cross-fade after a jump is over, so contrast is judged on the whole page. */
function bookIsWhole(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const book = document.querySelector('section[aria-label^="Page"]')?.closest('[class*="hardcover"]');
    return !!book && !book.hasAttribute('data-fading') && getComputedStyle(book).opacity === '1';
  });
}

test.describe('recite', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('/recite has active nav, both doors open, and passes axe at 1440 and 390 without downloading model', async ({
    page,
  }) => {
    test.slow();
    const consoleErrors: string[] = [];
    const tilawaRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('request', (req) => {
      if (req.url().includes('tilawa.dev')) tilawaRequests.push(req.url());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recite');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: copy.nav.recite, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('button', { name: copy.recite.findMicAria })).toBeVisible();

    const practiseCard = page.getByRole('main').getByRole('link', { name: copy.recite.practiseTitle });
    const mushafCard = page.getByRole('main').getByRole('link', { name: copy.recite.mushafCardTitle });
    await expect(practiseCard).toHaveAttribute('href', '/recite/practise');
    await expect(mushafCard).toHaveAttribute('href', '/recite/mushaf');

    expect(tilawaRequests).toEqual([]);
    await axe(page);

    // Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('button', { name: copy.recite.findMicAria })).toBeVisible();
    await axe(page);

    expect(consoleErrors).toEqual([]);
    expect(tilawaRequests).toEqual([]);
  });

  test('/recite/practise opens on the passage in an old link, and every way to choose works', async ({
    page,
  }) => {
    test.slow();
    const consoleErrors: string[] = [];
    const tilawaRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('request', (req) => {
      if (req.url().includes('tilawa.dev')) tilawaRequests.push(req.url());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recite?mode=practise&surah=67&from=3&to=9');
    await expect(page).toHaveURL(/\/recite\/practise\?surah=67&from=3&to=9$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.practise.title);
    await expect(page.getByLabel(copy.recite.pickerFromLabel, { exact: true })).toHaveValue('3');
    await expect(page.getByLabel(copy.recite.pickerToLabel, { exact: true })).toHaveValue('9');
    await axe(page);

    // The keyboard finds and picks a surah.
    const search = page.getByRole('combobox', { name: copy.recite.pickerSearchLabel });
    await search.fill('112');
    await search.press('Enter');
    await expect(page.getByLabel(copy.recite.pickerToLabel, { exact: true })).toHaveValue('4');

    await page.getByRole('radio', { name: copy.practise.byJuz }).click();
    const juz = page.getByRole('button', { name: /30/ });
    await juz.click();
    await expect(juz).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('radio', { name: copy.practise.methodLearn }).check();
    await expect(page.getByRole('radiogroup', { name: copy.practise.repeatsLabel })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('button', { name: copy.practise.startLabel, exact: true })).toBeInViewport();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    await axe(page);

    expect(consoleErrors).toEqual([]);
    expect(tilawaRequests).toEqual([]);
  });

  test('/recite/mushaf?page=3 renders 15 lines, ArrowLeft turns page, and axe is clean at 1440 and 390', async ({
    page,
  }) => {
    test.slow();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recite/mushaf?page=3');

    await expect(page.getByRole('link', { name: copy.nav.recite, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const page3 = page.locator('section[aria-label="Page 3"]');
    await expect(page3).toBeVisible();
    await expect(page3.locator('p')).toHaveCount(15);
    await axe(page);

    // ArrowLeft advances the RTL spread (3–4 -> 5–6).
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('section[aria-label="Page 5"]')).toBeVisible();
    await expect.poll(() => bookIsWhole(page)).toBe(true);

    // Mobile viewport check (single page).
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('section[aria-label="Page 5"]')).toBeVisible();
    await axe(page);

    expect(consoleErrors).toEqual([]);
  });

  test('on a 360 px phone the mushaf has the screen to itself, and it and Practise lead to each other', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/recite/mushaf?ayah=112:1');
    await expect(page.locator('section[aria-label="Page 604"]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-reader-away', '');

    const bar = page.getByRole('toolbar');
    await expect(bar).toBeInViewport({ ratio: 1 });
    expect(await bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await axe(page);

    await bar.getByRole('button', { name: /604/ }).click();
    await page.getByRole('dialog').getByRole('link', { name: copy.recite.mushafPractisePage }).click();
    await expect(page).toHaveURL(/\/recite\/practise\?page=604$/);
    await expect(page.locator('html')).not.toHaveAttribute('data-reader-away');
    await expect(page.locator('a[href="/recite/mushaf?ayah=112:1"]')).toBeVisible();
  });
});
