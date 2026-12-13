import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// /today reads live QF names through `pnpm dev` (.dev.vars). The hour, season and progress are all
// worked out in the browser, so each test sets the clock before the page loads.
async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

const at = (iso: string) => new Date(iso);
const period = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute('data-today-period'));
const greeting = (page: Page) => page.getByRole('heading', { level: 1 });
const seasonCard = (page: Page) => page.locator('section[aria-labelledby="se-h"]');

/** Records the hero's painting and the period on every frame, from the moment the hero exists. */
function recordPaintings() {
  const seen: string[] = [];
  const periods: (string | null)[] = [];
  Object.assign(window, { __paintings: seen, __periods: periods });
  const watch = () => {
    const layer = document
      .querySelector('#today-h')
      ?.closest('section')
      ?.querySelector('[aria-hidden] > div');
    if (layer) {
      seen.push(getComputedStyle(layer).backgroundImage);
      periods.push(document.documentElement.getAttribute('data-today-period'));
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}

const recorded = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __paintings: string[]; __periods: (string | null)[] };
    return { paintings: w.__paintings, periods: w.__periods };
  });

/** React's warnings about hydration and about <script> tags, which the pre-paint script must not cause. */
function reactWarnings(page: Page) {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (/hydrat|script tag/i.test(message.text())) warnings.push(message.text());
  });
  return warnings;
}

async function seed(page: Page, items: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
  }, items);
}

test.describe('Today', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('at night before Ramadan it counts down, with no accessibility violations', async ({ page }) => {
    test.slow();
    const warnings = reactWarnings(page);
    await page.clock.install({ time: at('2026-12-08T20:30:00') });
    await page.goto('/today');
    await expect(greeting(page)).toHaveAccessibleName('Good night');
    expect(await period(page)).toBe('night');
    await expect(seasonCard(page)).toContainText('Ramadan in 62 days');
    await expect(page.locator('a[href^="/quran/"]').first()).toBeVisible();
    await axe(page);
    expect(warnings).toEqual([]);
  });

  test('a full load before dawn shows the dawn painting from the first frame and fetches no other', async ({
    page,
  }) => {
    const warnings = reactWarnings(page);
    await page.clock.install({ time: at('2026-11-04T04:30:00') });
    await page.addInitScript(recordPaintings);
    await page.goto('/today');
    await expect(greeting(page)).toHaveAccessibleName('Good morning');
    expect(await period(page)).toBe('dawn');
    await page.waitForLoadState('networkidle');
    // The <head> script sets the period while the page is parsed, so every frame, the first
    // included, already names dawn and shows its painting.
    const { paintings, periods } = await recorded(page);
    expect(paintings.length).toBeGreaterThan(0);
    expect(periods.every((p) => p === 'dawn')).toBe(true);
    expect(paintings.every((p) => p.includes('today-fajr'))).toBe(true);
    expect(warnings).toEqual([]);
    // 4 Nov has no season card, so the night painting is on no <img>: every scene fetched that no
    // <img> shows is the hero's, and the only one allowed is dawn.
    const heroFetches = await page.evaluate(() => {
      const shown = new Set([...document.images].map((img) => img.currentSrc));
      return performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((name) => name.includes('/images/scenes/') && !shown.has(name))
        .map((name) => name.split('/').pop());
    });
    expect(heroFetches.length).toBeLessThanOrEqual(1);
    expect(heroFetches.every((name) => name?.startsWith('today-fajr'))).toBe(true);
  });

  test('arriving by client navigation shows dawn with no night frame', async ({ page }) => {
    test.slow();
    const warnings = reactWarnings(page);
    await page.clock.install({ time: at('2026-12-08T04:30:00') });
    await page.addInitScript(recordPaintings);
    await page.goto('/quran');
    // The top nav on desktop, the tab bar on phones: whichever Today link is showing.
    // By keyboard: in dev, Next's overlay badge sits over the phone tab bar's first item.
    const nav = page.getByRole('navigation', { name: /^(Main|Sections)$/ }).filter({ visible: true });
    await nav.getByRole('link', { name: 'Today', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/today$/);
    await expect(greeting(page)).toHaveAccessibleName('Good morning');
    const { paintings } = await recorded(page);
    expect(paintings.length).toBeGreaterThan(0);
    expect(paintings.every((p) => p.includes('today-fajr'))).toBe(true);
    expect(warnings).toEqual([]);
  });

  test('the period changes while the page is open', async ({ page }) => {
    await page.clock.install({ time: at('2026-12-08T19:29:00') });
    await page.goto('/today');
    await expect(greeting(page)).toHaveAccessibleName('Good evening');
    await page.clock.runFor(120_000);
    await expect(greeting(page)).toHaveAccessibleName('Good night');
    expect(await period(page)).toBe('night');
  });

  test('on Friday the season card offers Al-Kahf', async ({ page }) => {
    await page.clock.install({ time: at('2026-12-11T09:30:00') });
    await page.goto('/today');
    await expect(seasonCard(page)).toContainText("It's Friday");
    await expect(seasonCard(page).getByRole('link', { name: /Read Al-Kahf/ })).toHaveAttribute(
      'href',
      '/quran/18',
    );
    await expect(seasonCard(page).getByRole('link', { name: /story behind it/ })).toHaveAttribute(
      'href',
      '/quran/18#story',
    );
  });

  test('previews show Ramadan, Friday and before dawn from one cached page', async ({ page }) => {
    test.slow();
    await page.clock.install({ time: at('2026-12-08T14:00:00') });
    await page.goto('/today?preview=ramadan');
    await expect(seasonCard(page)).toContainText('preview');
    await expect(seasonCard(page)).toContainText(/Night \d+ of 30/);
    await expect(page.locator('section[aria-labelledby="jy-h"]')).toContainText('the 30 nights');
    await axe(page);
    await page.goto('/today?preview=friday');
    await expect(seasonCard(page)).toContainText("It's Friday");
    await page.goto('/today?preview=predawn');
    expect(await period(page)).toBe('dawn');
    await expect(greeting(page)).toHaveAccessibleName('Good morning');
  });

  test('Continue quotes the last ayah, and a failed fetch only hides the quote', async ({ page }) => {
    await seed(page, { 'rv:v1:session': { surah: 68, ayah: 4, at: '2026-12-08T10:00:00.000Z' } });
    await page.route('**/api/verses/68/1', (route) =>
      route.fulfill({
        json: { verses: [{ number: 4, translation: 'A stand-in line.' }], nextPage: null, totalVerses: 52 },
      }),
    );
    await page.goto('/today');
    const card = page.locator('section[aria-labelledby="cr-h"]');
    await expect(card).toContainText('A stand-in line.');
    await expect(card.getByRole('link', { name: /Continue/ })).toHaveAttribute('href', '/quran/68#ayah-4');

    await page.unroute('**/api/verses/68/1');
    await page.route('**/api/verses/68/1', (route) => route.fulfill({ status: 500, body: '' }));
    await page.reload();
    await expect(card.getByRole('link', { name: /Continue/ })).toBeVisible();
    await expect(card.locator('p').filter({ hasText: '“' })).toHaveCount(0);
  });

  test('with no session there is no Continue card and the journal invites a first note', async ({ page }) => {
    await page.goto('/today');
    await expect(page.locator('section[aria-labelledby="rd-h"]')).toContainText('A surah a day');
    await expect(page.locator('section[aria-labelledby="cr-h"]')).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby="jr-h"]')).toContainText(
      'Your reflections will gather here',
    );
    for (const chip of await page.locator('section[aria-labelledby="fe-h"] a').all()) {
      await expect(chip).toHaveAttribute('href', /^\/feelings\/[a-z-]+$/);
    }
  });

  test('inside the reading for today, one button continues it and there is no Continue card', async ({
    page,
  }) => {
    await seed(page, {
      'rv:v1:read': { 1: '2026-12-08T10:00:00.000Z' },
      'rv:v1:session': { surah: 2, ayah: 40, at: '2026-12-08T10:00:00.000Z' },
    });
    await page.goto('/today');
    const card = page.locator('section[aria-labelledby="rd-h"]');
    await expect(card.getByRole('link', { name: /^Continue from .+ 40$/ })).toHaveAttribute(
      'href',
      '/quran/2#ayah-40',
    );
    await expect(card.getByRole('link', { name: 'Pick your pace' })).toHaveAttribute('href', '/profile#goal');
    await expect(page.locator('section[aria-labelledby="cr-h"]')).toHaveCount(0);
  });

  test('Revise today sits above the reading from the first paint, and "Not today" hides it for the day', async ({
    page,
  }) => {
    await page.clock.install({ time: at('2026-12-08T20:30:00') });
    const slip = { key: '112:3', at: '2026-12-08T10:00:00.000Z' };
    await seed(page, {
      'rv:v1:recite-practice-log': {
        112: { runs: 2, lastRunAt: slip.at, lastCleanAt: null, slips: [slip, slip] },
      },
    });
    await page.goto('/today');
    const revise = page.getByRole('region', { name: 'Revise today' });
    const reading = page.locator('section[aria-labelledby="rd-h"]');
    await expect(reading).toBeVisible();
    const top = async (box: typeof revise) => (await box.boundingBox())?.y ?? Number.NaN;
    expect(await top(revise)).toBeLessThan(await top(reading));
    await axe(page);
    const dismiss = revise.getByRole('button', { name: 'Not today' });
    expect((await dismiss.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await dismiss.click();
    await expect(revise).toHaveCount(0);
    await page.reload();
    await expect(reading).toBeVisible();
    await expect(revise).toHaveCount(0);
    await page.clock.setSystemTime(at('2026-12-09T08:00:00'));
    await page.reload();
    await expect(revise).toBeVisible();
  });

  test('a very long note is clamped and nothing overflows sideways', async ({ page }) => {
    await seed(page, {
      'rv:v1:notes': {
        '68:4': { key: '68:4', text: 'x'.repeat(2000), updatedAt: '2026-12-08T10:00:00.000Z' },
      },
    });
    await page.goto('/today');
    const journal = page.locator('section[aria-labelledby="jr-h"]');
    await expect(journal.locator('blockquote')).toBeVisible();
    await expect(journal.getByRole('link', { name: 'Write a reflection' })).toHaveAttribute(
      'href',
      '/quran/68#ayah-4',
    );
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
