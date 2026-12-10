import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// /profile reads live QF names through `pnpm dev` (.dev.vars); the reader's data lives in this
// browser, so every test here is signed out. Copy is read from content/ so no wording is typed here.
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as {
  profile: Record<
    | 'pageAria'
    | 'guestName'
    | 'tabOverview'
    | 'tabSettings'
    | 'settingReadingGoal'
    | 'goalOptionJuz'
    | 'goalSavedDevice'
    | 'deleteDataRow'
    | 'deleteDataTitle'
    | 'deleteDataSurahs'
    | 'deleteDataKeep'
    | 'deleteDataButton'
    | 'deleteDataDone',
    string
  >;
  today: Record<'ramadanMarkRead' | 'ramadanMarkedReadUndo', string>;
};

const READ_KEY = 'rv:v1:read';
const READ_COUNT = 3;

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const goalRow = (page: Page) => page.getByRole('radiogroup', { name: copy.profile.settingReadingGoal });
const goalOption = (page: Page, name: string) => goalRow(page).getByRole('radio', { name, exact: true });

/**
 * Waits for every skeleton on screen to give way, so axe checks what a reader ends up with. Only
 * visible ones: a closed sheet's content waits, unseen, until the sheet opens.
 */
async function settled(page: Page) {
  await expect(page.locator('[aria-busy="true"]:visible')).toHaveCount(0, { timeout: 15_000 });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('loads on Overview with no accessibility violations, and Settings has none either', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.profile.guestName);
  await expect(tab(page, copy.profile.tabOverview)).toHaveAttribute('aria-selected', 'true');
  await settled(page);
  await axe(page);

  await tab(page, copy.profile.tabSettings).click();
  await expect(tab(page, copy.profile.tabSettings)).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/\/profile#settings$/);
  await expect(goalRow(page)).toBeVisible();
  await settled(page);
  await axe(page);
});

test('#goal opens Settings with the reading goal in view, gold for a moment under reduced motion', async ({
  page,
}) => {
  await page.goto('/profile#goal');
  await expect(tab(page, copy.profile.tabSettings)).toHaveAttribute('aria-selected', 'true');
  await expect(goalRow(page)).toBeInViewport();
  // Whether the row's background has no alpha: "transparent" may compute as any colour at 0.
  const clear = () =>
    page
      .locator('#set-goal')
      .evaluate((row) => /^rgba\(.+, 0\)$/.test(getComputedStyle(row).backgroundColor));
  await expect.poll(clear).toBe(false);
  await expect.poll(clear, { timeout: 10_000 }).toBe(true);
});

test('a goal picked here is still picked after a reload', async ({ page }) => {
  await page.goto('/profile#goal');
  const juz = goalOption(page, copy.profile.goalOptionJuz);
  await expect(juz).toHaveAttribute('aria-checked', 'false');
  await juz.click();
  await expect(juz).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('status').filter({ hasText: copy.profile.goalSavedDevice })).toBeVisible();

  await page.reload();
  await expect(tab(page, copy.profile.tabSettings)).toHaveAttribute('aria-selected', 'true');
  await expect(goalOption(page, copy.profile.goalOptionJuz)).toHaveAttribute('aria-checked', 'true');
});

test("Ramadan's Mark as read on Today toggles tonight's juz, and is kept", async ({ page }) => {
  await page.goto('/today?preview=ramadan');
  const mark = page.getByRole('button', { name: copy.today.ramadanMarkRead, exact: true });
  const undo = page.getByRole('button', { name: copy.today.ramadanMarkedReadUndo, exact: true });
  await expect(mark).toHaveAttribute('aria-pressed', 'false');
  // The click needs the page hydrated, so it is retried until it takes.
  await expect(async () => {
    if (await mark.isVisible()) await mark.click();
    await expect(undo).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 });
  }).toPass();

  await page.reload();
  await expect(undo).toHaveAttribute('aria-pressed', 'true');
  await undo.click();
  await expect(mark).toHaveAttribute('aria-pressed', 'false');
});

test("deleting this device's data asks first, keeps it on Escape, and clears it on Delete", async ({
  page,
}) => {
  await page.goto('/profile#settings');
  await page.evaluate(
    ([key, count]) => {
      const now = new Date().toISOString();
      const read: Record<string, string> = {};
      for (let n = 1; n <= Number(count); n++) read[String(n)] = now;
      localStorage.setItem(String(key), JSON.stringify(read));
    },
    [READ_KEY, READ_COUNT],
  );
  await page.reload();

  const row = page.getByRole('button', { name: copy.profile.deleteDataRow });
  const sheet = page.getByRole('dialog', { name: copy.profile.deleteDataTitle });
  await row.click();
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(copy.profile.deleteDataSurahs.replace('{n}', String(READ_COUNT)));
  await expect(sheet.getByRole('button', { name: copy.profile.deleteDataKeep })).toBeFocused();
  await axe(page);

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  expect(await page.evaluate((key) => localStorage.getItem(key), READ_KEY)).not.toBeNull();

  await row.click();
  await sheet.getByRole('button', { name: copy.profile.deleteDataButton, exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: copy.profile.deleteDataDone })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), READ_KEY)).toBeNull();
});
