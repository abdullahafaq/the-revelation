import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

type ExploreJson = { cards: { id: string; href: string }[] };
type Copy = { shell: { tabNavLabel: string }; nav: { explore: string } };

const explore = JSON.parse(
  readFileSync(new URL('../../content/explore.json', import.meta.url), 'utf8'),
) as ExploreJson;
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as Copy;

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('explore', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('loads with all cards and no accessibility violations at 1440 and 390', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/explore');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const card of explore.cards) {
      await expect(page.locator(`main a[href="${card.href}"]`)).toBeVisible();
    }
    await axe(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await axe(page);
  });

  test('phone tab bar shows 5 tabs at 390 with Explore active on /feelings', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/feelings');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const tabbar = page.getByRole('navigation', { name: copy.shell.tabNavLabel });
    await expect(tabbar).toBeVisible();
    await expect(tabbar.getByRole('link')).toHaveCount(5);
    await expect(tabbar.getByRole('link', { name: copy.nav.explore })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
