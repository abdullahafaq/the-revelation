import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

type Copy = {
  recite: {
    findMicAria: string;
    practiseOpen: string;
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

  test('loads start screen, opens Practise sheet, and passes axe at 1440 and 390 without downloading model', async ({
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
    await expect(page.getByRole('button', { name: copy.recite.findMicAria })).toBeVisible();
    const practiseBtn = page.getByRole('button', { name: copy.recite.practiseOpen });
    await expect(practiseBtn).toBeVisible();

    // Never download model before the reader taps the mic or starts practising.
    expect(tilawaRequests).toEqual([]);
    await axe(page);

    // Open Practise sheet and check search + close.
    await practiseBtn.click();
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
});
