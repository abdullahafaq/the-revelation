import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

type ExploreJson = {
  cards: { id: string; href: string; hidden?: boolean }[];
  categories: { title: string; items: string[] }[];
};
type Copy = {
  shell: { mainNavLabel: string; exploreMenuLabel: string; tabNavLabel: string };
  nav: { explore: string };
};

const explore = JSON.parse(
  readFileSync(new URL('../../content/explore.json', import.meta.url), 'utf8'),
) as ExploreJson;
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as Copy;

const shown = explore.cards.filter((card) => !card.hidden);
const rows = explore.categories.filter(({ items }) => shown.some((card) => items.includes(card.id)));

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('explore', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('loads its rows with every card that is not hidden and no accessibility violations at 1440 and 390', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/explore');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('main').getByRole('heading', { level: 2 })).toHaveText(
      rows.map((row) => row.title),
    );
    const links = page.locator('main li a');
    await expect(links).toHaveCount(shown.length);
    for (const card of shown) {
      await expect(page.locator(`main a[href="${card.href}"]`)).toBeVisible();
    }
    await axe(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await axe(page);
  });

  test('menu opens on hover, moves by arrow keys, and Escape closes it and returns focus', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 645 });
    await page.goto('/explore');
    const trigger = page
      .getByRole('navigation', { name: copy.shell.mainNavLabel, exact: true })
      .getByRole('link', { name: copy.nav.explore, exact: true });
    const menu = page.getByRole('navigation', { name: copy.shell.exploreMenuLabel });
    const links = menu.getByRole('link');

    // Hover does nothing until the page is interactive, so leave and come back until it opens.
    await expect(async () => {
      await page.mouse.move(0, 400);
      await trigger.hover();
      await expect(menu).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(links).toHaveCount(shown.length);
    await axe(page);
    await page.mouse.move(0, 400);
    await expect(menu).toBeHidden();

    await trigger.focus();
    await page.keyboard.press('ArrowDown');
    await expect(links.first()).toBeFocused();
    await page.keyboard.press('End');
    await expect(links.last()).toBeFocused();
    await page.keyboard.press('Home');
    await expect(links.first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('phone tab bar shows 5 tabs at 390 with Discover active on /feelings', async ({ page }) => {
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
