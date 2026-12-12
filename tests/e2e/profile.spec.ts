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
    | 'tabJournal'
    | 'tabBookmarks'
    | 'tabSettings'
    | 'journalMenuDelete'
    | 'settingReadingGoal'
    | 'goalOptionJuz'
    | 'goalSavedDevice'
    | 'deleteDataRow'
    | 'deleteDataTitle'
    | 'deleteDataSurahs'
    | 'deleteDataKeep'
    | 'deleteDataButton'
    | 'deleteDataDone'
    | 'selectedDayAyahs'
    | 'selectedDayCloseAria',
    string
  >;
  today: Record<'ramadanMarkRead' | 'ramadanMarkedReadUndo', string>;
  journey: Record<'orderAria' | 'modeMushaf', string>;
};

const READ_KEY = 'rv:v1:read';
const READ_COUNT = 3;
const NOTES_KEY = 'rv:v1:notes';
const BOOKMARKS_KEY = 'rv:v1:bookmarks';
// Our own test notes, never Quran text; the older one is in Arabic script to check its direction.
const NOTES = {
  '2:255': { key: '2:255', text: 'A line written after reading.', updatedAt: '2026-12-09T20:00:00.000Z' },
  '68:4': { key: '68:4', text: 'ملاحظة قصيرة بعد القراءة', updatedAt: '2026-12-08T20:00:00.000Z' },
};
// The order each store keeps them in: oldest first.
const BOOKMARKS = ['68:4', '2:255'];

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
  // The first render makes three Quran Foundation calls; a cold dev server can take longer than 5 s.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.profile.guestName, {
    timeout: 15_000,
  });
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

test('Journal and Bookmarks show what this device holds, with no accessibility violations', async ({
  page,
}) => {
  await page.goto('/profile#journal');
  await page.evaluate(
    ([notesKey, notes, bookmarksKey, bookmarks]) => {
      localStorage.setItem(notesKey, JSON.stringify(notes));
      localStorage.setItem(bookmarksKey, JSON.stringify(bookmarks));
    },
    [NOTES_KEY, NOTES, BOOKMARKS_KEY, BOOKMARKS] as const,
  );
  await page.reload();

  const panel = page.getByRole('tabpanel');
  await expect(tab(page, copy.profile.tabJournal)).toHaveAttribute('aria-selected', 'true');
  const entries = panel.locator('[data-note-open]');
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toHaveAttribute('data-note-open', '2:255');
  // The Arabic note sets its own direction (dir=auto on its text), not the page's.
  expect(
    await entries
      .last()
      .locator('xpath=ancestor::article//p')
      .evaluate((text) => getComputedStyle(text).direction),
  ).toBe('rtl');
  await settled(page);
  await axe(page);

  // Deleting from an entry's menu closes it and puts focus on the next entry, not the page.
  await panel.locator('button[aria-haspopup="dialog"]').first().click();
  await page.getByRole('button', { name: copy.profile.journalMenuDelete, exact: true }).click();
  await expect(entries).toHaveCount(1);
  await expect(panel.locator('[data-note-open="68:4"]')).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await tab(page, copy.profile.tabBookmarks).click();
  await expect(tab(page, copy.profile.tabBookmarks)).toHaveAttribute('aria-selected', 'true');
  const opens = page.getByRole('tabpanel').locator('[data-bookmark-open]');
  await expect(opens).toHaveCount(2);
  await expect(opens.first()).toHaveAttribute('data-bookmark-open', '2:255');
  // Each card's verse text arrives as it nears the screen, in place of its shimmer.
  await expect(page.getByRole('tabpanel').locator('[lang="ar"]')).toHaveCount(2, { timeout: 15_000 });
  await settled(page);
  await axe(page);
});

test("the year's heatmap opens a day with a click and walks the days with the keys", async ({ page }) => {
  await page.goto('/profile');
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
  await settled(page);

  const grid = page.getByRole('grid');
  const today = grid.locator('[data-today]');
  await expect(today).toHaveAttribute('tabindex', '0');
  await today.click();
  await expect(today).toHaveAttribute('aria-selected', 'true');
  // The day's line, its number left free so no count is typed here.
  const [before, after] = copy.profile.selectedDayAyahs.split('{ayahs}');
  await expect(page.getByText(new RegExp(`^${before}[\\d,]+${after}$`))).toBeVisible();
  await axe(page);

  await page.keyboard.press('Home');
  await expect(today).toHaveAttribute('tabindex', '-1');
  await expect(grid.locator('[role="gridcell"][tabindex="0"]')).toBeFocused();
  await page.keyboard.press('End');
  await expect(today).toBeFocused();

  await page.getByRole('button', { name: copy.profile.selectedDayCloseAria }).click();
  await expect(today).toHaveAttribute('aria-selected', 'false');

  // Hovering a top-row day and a first-column day keeps the tooltip fully inside the scroller.
  const scroller = page.locator('[data-heat-scroll]');
  const tip = page.locator('[data-heat-tip]');
  for (const selector of ['[role="gridcell"][data-spot^="0-"]', '[role="gridcell"][data-spot$="-0"]']) {
    const cell = grid.locator(selector).first();
    await cell.scrollIntoViewIfNeeded();
    await cell.hover();
    await expect(tip).toBeVisible();
    const sBox = await scroller.boundingBox();
    const tBox = await tip.boundingBox();
    expect(sBox).not.toBeNull();
    expect(tBox).not.toBeNull();
    if (!sBox || !tBox) continue;
    expect(tBox.x).toBeGreaterThanOrEqual(sBox.x - 1);
    expect(tBox.x + tBox.width).toBeLessThanOrEqual(sBox.x + sBox.width + 1);
    expect(tBox.y).toBeGreaterThanOrEqual(sBox.y - 1);
    expect(tBox.y + tBox.height).toBeLessThanOrEqual(sBox.y + sBox.height + 1);
  }
});

test('Your road switches between Revelation order and Mushaf, remembers the choice, and links Journey in the same order', async ({
  page,
}) => {
  await page.goto('/profile');
  await settled(page);

  const group = page.getByRole('radiogroup', { name: copy.journey.orderAria });
  const rev = group.getByRole('radio').first();
  const mushaf = group.getByRole('radio', { name: copy.journey.modeMushaf, exact: true });
  const journeyLink = page.getByRole('link', { name: /Open Journey/i });

  await expect(rev).toHaveAttribute('aria-checked', 'true');
  await expect(journeyLink).toHaveAttribute('href', '/journey');

  await mushaf.click();
  await expect(mushaf).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#pf-road')).toContainText('Juz 1–5');
  await expect(journeyLink).toHaveAttribute('href', '/journey?order=mushaf');
  await axe(page);

  await page.reload();
  await settled(page);
  await expect(mushaf).toHaveAttribute('aria-checked', 'true');
  await expect(journeyLink).toHaveAttribute('href', '/journey?order=mushaf');

  await mushaf.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(rev).toHaveAttribute('aria-checked', 'true');
  await expect(journeyLink).toHaveAttribute('href', '/journey');
});
