import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// /duas reads live QF ayahs through `pnpm dev` (.dev.vars); CI runs only check + build (D-014).
// No dua or Quran wording is typed here: ids, titles and button names come from content/.
type Copy = {
  duas: {
    viewNeed: string;
    viewProphets: string;
    allDuasLink: string;
    saveButton: string;
    savedButton: string;
    nextDuaButton: string;
    needJumpAria: string;
  };
  feelings: { seeDuaLink: string };
};
const { duas: t, feelings } = JSON.parse(
  readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8'),
) as Copy;
const content = JSON.parse(readFileSync(new URL('../../content/duas.json', import.meta.url), 'utf8')) as {
  duas: { id: string; title: string }[];
  people: { duas: string[] }[];
  needs: { chip: string; duas: string[] }[];
};
const firstId = content.people[0]?.duas[0] ?? '';
const firstTitle = content.duas.find((d) => d.id === firstId)?.title ?? '';
const needChips = content.needs.map((n) => n.chip);

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('duas', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('the prophets view loads with no accessibility violations', async ({ page }) => {
    test.slow();
    await page.goto('/duas');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('radio', { name: t.viewProphets })).toBeChecked();
    await expect(page.locator(`main a[href="/duas#${firstId}"]`)).toBeVisible();
    await axe(page);
  });

  test('by need has chips that follow the scroll, with no accessibility violations', async ({ page }) => {
    test.slow();
    await page.goto('/duas');
    await page.getByRole('radio', { name: t.viewNeed }).click();
    const nav = page.getByRole('navigation', { name: t.needJumpAria });
    await expect(nav.getByRole('button')).toHaveCount(needChips.length);
    await axe(page);

    const second = nav.getByRole('button', { name: needChips[1] ?? '', exact: true });
    await expect(nav.getByRole('button', { name: needChips[0] ?? '', exact: true })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await second.click();
    await expect(second).toHaveAttribute('aria-current', 'true');
    await expect(nav.locator('[aria-current="true"]')).toHaveCount(1);
  });

  test('a card opens the dua, Next changes it, and Escape returns to the list', async ({ page }) => {
    test.slow();
    await page.goto('/duas');
    await page.locator(`main a[href="/duas#${firstId}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/duas#${firstId}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(firstTitle);
    await axe(page);

    await page.locator('button', { hasText: t.nextDuaButton }).click();
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(firstTitle);
    await expect(page).not.toHaveURL(new RegExp(`#${firstId}$`));

    await page.keyboard.press('Escape');
    await expect(page.getByRole('radiogroup')).toBeVisible();
    await expect(page).toHaveURL(/\/duas$/);
  });

  test("the browser's Back and 'All duas' both return to the list", async ({ page }) => {
    test.slow();
    await page.goto('/duas');
    await page.locator(`main a[href="/duas#${firstId}"]`).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(firstTitle);
    await page.goBack();
    await expect(page.getByRole('radiogroup')).toBeVisible();

    await page.goto(`/duas#${firstId}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(firstTitle);
    await page.getByRole('button', { name: t.allDuasLink }).click();
    await expect(page.getByRole('radiogroup')).toBeVisible();
  });

  test('Save is pressed after a click and is still there after a reload', async ({ page }) => {
    test.slow();
    await page.goto(`/duas#${firstId}`);
    const save = page.getByRole('button', { name: t.saveButton, exact: true });
    await expect(save).toBeEnabled();
    await save.click();
    const saved = page.getByRole('button', { name: t.savedButton, exact: true });
    await expect(saved).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    const again = page.getByRole('button', { name: t.savedButton, exact: true });
    await expect(again).toHaveAttribute('aria-pressed', 'true');

    // Put the device back as it was, so a retry starts from nothing saved.
    await again.click();
    await expect(page.getByRole('button', { name: t.saveButton, exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test("Back after closing a dua doesn't reopen it", async ({ page }) => {
    test.slow();
    await page.goto('/feelings');
    await page.goto('/duas');
    await page.locator(`main a[href="/duas#${firstId}"]`).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(firstTitle);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('radiogroup')).toBeVisible();
    await expect(page).toHaveURL(/\/duas$/);
    // The card that opened the dua has focus again.
    await expect(page.locator(`main a[href="/duas#${firstId}"]`)).toBeFocused();

    // Closing stepped back to the list's own entry: one Back leaves /duas for the page before it,
    // never reopening the dua or landing on a second copy of the list.
    await page.goBack();
    await expect(page).toHaveURL(/\/feelings$/);
  });

  test('a direct load of a dua never shows the list', async ({ page }) => {
    test.slow();
    // Counts the frames in which the list's switch is visible, from the first one.
    await page.addInitScript(() => {
      const w = window as unknown as { __listFrames: number };
      w.__listFrames = 0;
      const tick = () => {
        const list = document.querySelector('[role="radiogroup"]');
        if (list && getComputedStyle(list).visibility !== 'hidden') w.__listFrames++;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.goto(`/duas#${firstId}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(firstTitle);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as unknown as { __listFrames: number }).__listFrames)).toBe(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-dua-pending', '');
  });

  test('an unknown fragment shows the list', async ({ page }) => {
    test.slow();
    await page.goto('/duas#nope');
    await expect(page.getByRole('radiogroup')).toBeVisible();
    await expect(page.locator(`main a[href="/duas#${firstId}"]`)).toBeVisible();
  });

  test("a feeling's dua link lands on that dua", async ({ page }) => {
    test.slow();
    const feeling = (
      JSON.parse(
        readFileSync(new URL('../../content/feelings/index.json', import.meta.url), 'utf8'),
      ) as string[]
    )[0];
    await page.goto(`/feelings/${feeling}`);
    await page.waitForLoadState('networkidle');
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    const link = page.getByRole('link', { name: feelings.seeDuaLink });
    const href = await link.getAttribute('href');
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`), { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: t.allDuasLink })).toBeVisible();
  });
});
