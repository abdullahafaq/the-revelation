import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// /journey reads live QF names through `pnpm dev` (.dev.vars). Progress lives in localStorage, so a
// test seeds it before the page loads. Copy is read from content/ so no wording is typed here.
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as {
  journey: { tagUpNext: string; tagTonight: string; watchStory: string };
};

const READ_KEY = 'rv:v1:read';
const SURAH_COUNT = 114;
const SCENES = '/images/scenes/';
// Stops are 0x0 wrappers, so they are attached but never "visible".
const FIRST_STOP = '[data-stop="0"] button';
const NEXT_STOP = '[data-stop="1"] button';
const CHIP = 'button[aria-haspopup="dialog"][data-fixed]';

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

function consoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

function sceneRequests(page: Page) {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes(SCENES)) urls.push(request.url());
  });
  return urls;
}

/** Sums layout shifts from the start of navigation (buffered) so the road appearing is counted. */
async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts = { value: 0 };
    Object.assign(window, { __shifts: shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!shift.hadRecentInput) shifts.value += shift.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

const shiftTotal = (page: Page) =>
  page.evaluate(() => (window as unknown as { __shifts: { value: number } }).__shifts.value);

async function seedRead(page: Page, count: number) {
  await page.addInitScript(
    ([key, upTo]) => {
      const now = new Date().toISOString();
      const read: Record<string, string> = {};
      for (let n = 1; n <= Number(upTo); n++) read[String(n)] = now;
      localStorage.setItem(String(key), JSON.stringify(read));
    },
    [READ_KEY, count],
  );
}

const seedAllRead = (page: Page) => seedRead(page, SURAH_COUNT);

async function openRoad(page: Page, query = '') {
  await page.goto(`/journey${query}`);
  await page.waitForSelector('[data-stop]', { state: 'attached' });
}

const overflowX = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('Journey', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('loads with no console errors, no accessibility violations and a marked next stop', async ({
    page,
  }) => {
    test.slow();
    const errors = consoleErrors(page);
    await openRoad(page);
    await expect(page.getByText(copy.journey.tagUpNext).first()).toBeVisible();
    await axe(page);
    expect(errors).toEqual([]);
  });

  test('the juz road opens from ?order=mushaf and counts a night as Tonight in Ramadan', async ({ page }) => {
    await openRoad(page, '?order=mushaf&preview=ramadan');
    // The arrival opens the current stop's card, whose kicker carries the tag with the title after it.
    await expect(page.getByText(copy.journey.tagTonight).first()).toBeVisible();
    await axe(page);
  });

  test('with every surah read, no stop is marked next', async ({ page }) => {
    await seedAllRead(page);
    await openRoad(page);
    await expect(page.locator('[data-stop]').first()).toBeAttached();
    // Progress resolves after the first render, so wait for a stop to be read before asserting absence.
    await expect(page.locator(FIRST_STOP)).toHaveAttribute('aria-label', /.+/);
    await expect(page.getByText(copy.journey.tagUpNext)).toHaveCount(0);
    await expect(page.getByText(copy.journey.tagTonight)).toHaveCount(0);
  });

  for (const motion of ['reduce', 'no-preference'] as const) {
    for (const query of ['', '?order=mushaf']) {
      test(`a full load requests at most two scene paintings (${query || 'revelation'}, motion ${motion})`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: motion });
        const scenes = sceneRequests(page);
        await openRoad(page, query);
        await page.waitForLoadState('networkidle');
        expect(scenes.length).toBeLessThanOrEqual(2);
      });
    }
  }

  test('the road appearing causes no layout shift', async ({ page }) => {
    await watchShifts(page);
    await openRoad(page);
    await page.waitForLoadState('networkidle');
    expect(await shiftTotal(page)).toBeLessThan(0.01);
  });

  test('the road appearing causes no layout shift for a reader deep in the road', async ({ page }) => {
    await seedRead(page, 113);
    await watchShifts(page);
    await openRoad(page);
    await page.waitForLoadState('networkidle');
    expect(await shiftTotal(page)).toBeLessThan(0.01);
  });

  test.describe('on a wide screen', () => {
    test.skip(({ viewport }) => (viewport?.width ?? 0) < 768, 'keyboard road is the sideways one');

    test('ArrowRight and ArrowLeft step between chapters when no control is focused', async ({ page }) => {
      await openRoad(page);
      const heading = page.locator('section[aria-live="polite"] h2');
      await expect(heading).toBeVisible();
      const firstTitle = (await heading.textContent()) ?? '';
      await page.keyboard.press('ArrowRight');
      await expect(heading).not.toHaveText(firstTitle);
      await page.keyboard.press('ArrowLeft');
      await expect(heading).toHaveText(firstTitle);
    });

    test('ArrowRight moves focus to the next stop, and the road follows', async ({ page }) => {
      await openRoad(page);
      const first = page.locator(FIRST_STOP);
      await first.focus();
      await expect(first).toBeFocused();
      const before = await first.boundingBox();
      await page.keyboard.press('ArrowRight');
      await expect(page.locator(NEXT_STOP)).toBeFocused();
      // A stop already in view needs no glide, so walk on until the road has had to follow the focus.
      for (let i = 2; i <= 6; i++) {
        await page.keyboard.press('ArrowRight');
        await expect(page.locator(`[data-stop="${i}"] button`)).toBeFocused();
      }
      await expect.poll(async () => (await first.boundingBox())?.x).not.toBe(before?.x);
      await page.keyboard.press('End');
      await expect(page.locator('[data-stop]').last().locator('button')).toBeFocused();
      const box = await page.locator('[data-stop]').last().locator('button').boundingBox();
      expect(box).not.toBeNull();
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect(box?.x ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
    });

    test('Watch the story on the first chapter opens part 1 of the story', async ({ page }) => {
      await openRoad(page);
      const watch = page.getByRole('link', { name: copy.journey.watchStory }).first();
      await expect(watch).toHaveAttribute('href', '/story?part=1');
      await watch.click();
      await expect(page).toHaveURL(/\/story\?part=1/);
    });

    test('Enter opens a stop card, Escape closes it with focus back, and Read opens the surah', async ({
      page,
    }) => {
      await openRoad(page);
      const stop = page.locator(FIRST_STOP);
      await stop.focus();
      await page.keyboard.press('Enter');
      const card = page.locator('[data-card]');
      await expect(card).toBeVisible();
      await expect(stop).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(card).toHaveCount(0);
      await expect(stop).toBeFocused();
      await page.keyboard.press('Enter');
      const read = card.locator('a[href]').first();
      await expect(read).toBeVisible();
      await read.click();
      await expect(page).toHaveURL(/\/quran\/\d+$/);
    });

    // The sheet's exit is a spring with motion and a fade without; either must end while it's hidden.
    for (const motion of ['reduce', 'no-preference'] as const) {
      test(`a chapter sheet open while the page widens past 768 px closes, and the road takes clicks (motion ${motion})`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: motion });
        await page.setViewportSize({ width: 744, height: 1024 });
        await openRoad(page);
        await page.locator(CHIP).click();
        await expect(page.locator('dialog[open]')).toBeVisible();
        await page.setViewportSize({ width: 1024, height: 744 });
        await expect(page.locator('dialog[open]')).toHaveCount(0);
        await expect
          .poll(() => page.evaluate(() => document.documentElement.style.overflow))
          .not.toBe('hidden');
        const stop = page.locator(FIRST_STOP);
        await expect(stop).toHaveAttribute('aria-label', /.+/);
        await stop.click();
        await expect(stop).toHaveAttribute('aria-expanded', 'true');
      });
    }

    test('keys under an open modal dialog leave the road where it is', async ({ page }) => {
      await openRoad(page);
      const first = page.locator(FIRST_STOP);
      await expect(first).toHaveAttribute('aria-label', /.+/);
      const before = (await first.boundingBox())?.x;
      await page.evaluate(() => {
        const dialog = document.createElement('dialog');
        dialog.textContent = 'modal';
        document.body.append(dialog);
        dialog.showModal();
      });
      await page.keyboard.press('End');
      // Nothing to wait for when the road rightly stays put; give a glide time to have started.
      await page.waitForTimeout(500);
      expect((await first.boundingBox())?.x).toBe(before);
    });

    test('Escape on one stop closes the hover card of another and leaves focus where it is', async ({
      page,
    }) => {
      await openRoad(page);
      const focused = page.locator(FIRST_STOP);
      const hovered = page.locator('[data-stop="2"] button');
      await hovered.hover();
      await expect(hovered).toHaveAttribute('aria-expanded', 'true');
      await focused.focus();
      await page.keyboard.press('Escape');
      await expect(hovered).toHaveAttribute('aria-expanded', 'false');
      await expect(focused).toBeFocused();
    });

    test('a pinned card closes when the page narrows to the phone road, and stays closed back', async ({
      page,
    }) => {
      await openRoad(page);
      const stop = page.locator(NEXT_STOP);
      await stop.focus();
      await page.keyboard.press('Enter');
      await expect(stop).toHaveAttribute('aria-expanded', 'true');
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.locator(CHIP)).toBeVisible();
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(page.locator(NEXT_STOP)).toHaveAttribute('aria-label', /.+/);
      await expect(page.locator(NEXT_STOP)).toHaveAttribute('aria-expanded', 'false');
    });
  });

  test.describe('on a phone', () => {
    test.skip(({ viewport }) => (viewport?.width ?? 0) >= 768, 'the chip and sheet are the phone road');

    test('has no horizontal overflow or violations, and the chip opens the chapter sheet', async ({
      page,
    }) => {
      const errors = consoleErrors(page);
      await openRoad(page);
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      await axe(page);
      await page.locator(CHIP).click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole('navigation')).toBeVisible();
      await axe(page);
      expect(errors).toEqual([]);
    });
  });
});
