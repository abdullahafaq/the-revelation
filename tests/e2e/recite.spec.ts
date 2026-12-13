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
    tabLearn: string;
    tabRecite: string;
    tabTest: string;
    tabProgress: string;
    searchJuzLabel: string;
    byJuz: string;
    chooseChange: string;
    chooseTitle: string;
    startLearn: string;
    startRecite: string;
    startTest: string;
    resumeContinue: string;
    repeatsLabel: string;
    progressNone: string;
    progressSurahs: string;
    beginTitle: string;
    storyOpen: string;
    storyBack: string;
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
    await expect(
      page.getByRole('banner').getByRole('link', { name: copy.nav.recite, exact: true }),
    ).toHaveAttribute('aria-current', 'page');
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
    const juz = page.getByRole('option', { name: /30/ });
    await juz.click();
    await expect(juz).toHaveAttribute('aria-selected', 'true');

    // Each tab has its own link, its own options and its own Start, and Back returns to the one before.
    const tabs = page.getByRole('navigation', { name: copy.practise.title });
    await tabs.getByRole('link', { name: copy.practise.tabLearn, exact: true }).click();
    await expect(page).toHaveURL(/\?tab=learn$/);
    await expect(page.getByRole('radiogroup', { name: copy.practise.repeatsLabel })).toBeVisible();
    await expect(page.getByRole('button', { name: copy.practise.startLearn })).toBeVisible();
    await tabs.getByRole('link', { name: copy.practise.tabTest, exact: true }).click();
    await expect(page.getByRole('button', { name: copy.practise.startTest })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('button', { name: copy.practise.startLearn })).toBeVisible();

    // A short laptop and a phone still show Start without scrolling; the phone's list is behind Change.
    await page.setViewportSize({ width: 1440, height: 645 });
    await expect(page.getByRole('button', { name: copy.practise.startLearn })).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(page.getByRole('button', { name: copy.practise.startLearn })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: new RegExp(`^${copy.practise.chooseChange}`) }).click();
    const sheet = page.getByRole('dialog', { name: copy.practise.chooseTitle });
    await expect(sheet.getByRole('combobox', { name: copy.practise.searchJuzLabel })).toBeVisible();
    await sheet.getByRole('option', { name: /29/ }).click();
    await expect(sheet).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    await axe(page);

    expect(consoleErrors).toEqual([]);
    expect(tilawaRequests).toEqual([]);
  });

  test('Practise opens on a welcome, then on where you stopped, with progress and a story that returns', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recite/practise');
    await expect(page.getByRole('heading', { name: copy.practise.beginTitle })).toBeVisible();
    await axe(page);
    await page.goto('/recite/practise?tab=progress');
    await expect(page.getByText(copy.practise.progressNone)).toBeVisible();

    await page.evaluate(() => {
      const at = new Date().toISOString();
      localStorage.setItem(
        'rv:v1:practise-last',
        JSON.stringify({
          passage: [{ surah: 67, fromAyah: 1, toAyah: 30 }],
          method: 'memory',
          reached: 12,
          done: false,
        }),
      );
      localStorage.setItem(
        'rv:v1:recite-practice-log',
        JSON.stringify({
          67: {
            runs: 1,
            lastRunAt: at,
            lastCleanAt: null,
            slips: [{ key: '67:6', at, words: 1 }],
            clean: { '67:1': at },
            pauses: [],
          },
        }),
      );
    });
    await page.goto('/recite/practise');
    await expect(page.getByRole('button', { name: copy.practise.resumeContinue })).toBeVisible();
    await expect(page.getByRole('button', { name: /67:6/ })).toBeVisible();
    await axe(page);

    await page
      .getByRole('navigation', { name: copy.practise.title })
      .getByRole('link', { name: copy.practise.tabProgress })
      .click();
    await expect(page.getByRole('heading', { name: copy.practise.progressSurahs })).toBeVisible();
    // The tab's colours cross over in 200 ms: contrast is judged once they have.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    await axe(page);
    await page.getByRole('button', { name: /^67/ }).click();
    await expect(page).toHaveURL(/\?tab=recite$/);
    await expect(page.getByRole('button', { name: copy.practise.startRecite })).toBeVisible();

    // The story opens only when asked for, and Escape comes back to its own button.
    const card = page.getByRole('button', { name: new RegExp(copy.practise.storyOpen) });
    await card.click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(card).toBeFocused();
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

    await expect(
      page.getByRole('banner').getByRole('link', { name: copy.nav.recite, exact: true }),
    ).toHaveAttribute('aria-current', 'page');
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
