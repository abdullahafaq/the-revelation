import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

type Copy = {
  nav: { recite: string };
  recite: {
    findMicAria: string;
    practiseTitle: string;
    mushafCardTitle: string;
    pickerTitle: string;
    pickerSearchPlaceholder: string;
    pickerCloseAria: string;
  };
};

const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as Copy;

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('recite', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('/recite has active nav, both cards work, and passes axe at 1440 and 390 without downloading model', async ({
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

    const practiseCard = page.getByRole('button', { name: new RegExp(copy.recite.practiseTitle) });
    const mushafCard = page.getByRole('link', { name: new RegExp(copy.recite.mushafCardTitle) });
    await expect(practiseCard).toBeVisible();
    await expect(mushafCard).toHaveAttribute('href', '/recite/mushaf');

    expect(tilawaRequests).toEqual([]);
    await axe(page);

    // Open Practise sheet and check search + close.
    await practiseCard.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: copy.recite.pickerTitle })).toBeVisible();
    const search = dialog.getByPlaceholder(copy.recite.pickerSearchPlaceholder);
    await search.fill('112');
    await expect(dialog.getByRole('option').first()).toBeVisible();
    await dialog.getByRole('button', { name: copy.recite.pickerCloseAria }).click();
    await expect(dialog).toBeHidden();

    // Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('button', { name: copy.recite.findMicAria })).toBeVisible();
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

    // Mobile viewport check (single page).
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('section[aria-label="Page 5"]')).toBeVisible();
    await axe(page);

    expect(consoleErrors).toEqual([]);
  });
});
