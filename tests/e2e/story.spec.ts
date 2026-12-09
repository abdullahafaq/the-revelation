import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// /story reads live QF text through `pnpm dev` (.dev.vars). Recitations are swapped for generated
// silence so no test streams QF audio. No story or Quran wording is typed here: only roles, urls,
// counts and the control names that come from copy.
const SILENCE = readFileSync(new URL('./fixtures/silence.wav', import.meta.url));
const SCENES = '/images/scenes/';

// Each screen fades in (450 ms, kept under reduced motion) and the painting cross-fades; contrast
// measured mid-fade is not the screen's, so let them finish first.
async function axe(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime ?? Number.NaN))
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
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

const overflowX = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// The server renders part 1's opener and the place in the url is applied after hydration, so wait
// for the screen asked for.
async function open(page: Page, query: string, screen = 'open') {
  await page.goto(`/story${query}`);
  await expect(page.locator('[data-story-stage]')).toHaveAttribute('data-kind', screen);
}

const stage = (page: Page) => page.locator('[data-story-stage]');
const next = (page: Page) => page.getByRole('button', { name: /^(Next|Next part)$/ });

test.describe('Story', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('https://download.quranicaudio.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'audio/wav', body: SILENCE }),
    );
  });

  test('loads with no console errors, no axe violations, and no nav or footer', async ({ page }) => {
    test.slow();
    const errors = consoleErrors(page);
    await open(page, '');
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(page.getByRole('contentinfo')).toHaveCount(0);
    await axe(page);
    expect(errors).toEqual([]);
  });

  test('a full load requests at most two scene paintings', async ({ page }) => {
    const scenes: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(SCENES)) scenes.push(request.url());
    });
    await open(page, '');
    await page.waitForLoadState('networkidle');
    expect(scenes.length).toBeLessThanOrEqual(2);
  });

  test('axe is clean on a step, the key ayah, an end and the opener of a later part', async ({ page }) => {
    test.slow();
    await open(page, '?part=1&step=1', 'step');
    await axe(page);
    await open(page, '?part=1&step=2', 'ayah');
    await axe(page);
    await open(page, '?part=1&step=4', 'end');
    await axe(page);
    await open(page, '?part=2&step=0', 'open');
    await axe(page);
  });

  test('a map screen is an image with a name, and is accessible', async ({ page }) => {
    test.slow();
    await open(page, '?part=4&step=2', 'map');
    await expect(page.getByRole('img', { name: /^Map of the Hijaz/ })).toBeVisible();
    await axe(page);
  });

  test('the ending shows the masked Akmaltu, a play button, and Walk the Journey goes to /journey', async ({
    page,
  }) => {
    test.slow();
    await open(page, '?part=6&step=3', 'final');
    await expect(page.getByRole('img', { name: /Akmaltu/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play the recitation' })).toBeVisible();
    await axe(page);
    await page.getByRole('link', { name: 'Walk the Journey' }).click();
    await expect(page).toHaveURL(/\/journey$/);
  });

  test('the play button presses on click', async ({ page }) => {
    await page.route('**/api/audio/**', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response });
    });
    await open(page, '?part=1&step=2', 'ayah');
    const play = page.getByRole('button', { name: 'Play the recitation' });
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await play.click();
    await expect(page.getByRole('button', { name: /^Pause/ })).toHaveAttribute('aria-pressed', 'true');
    // The recitation request may still be in flight when the test ends.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test.describe('on a wide screen', () => {
    test.skip(({ viewport }) => (viewport?.width ?? 0) < 768, 'the keyboard walk is the desktop one');

    test('ArrowRight walks part 1 to its end screen, Next part opens part 2, Back returns', async ({
      page,
    }) => {
      await open(page, '?part=1');
      const screens = await page.locator('footer [class*="segments"] > span').count();
      expect(screens).toBeGreaterThan(1);
      await page.locator('section[tabindex="-1"]').focus();
      for (let i = 1; i < screens; i++) await page.keyboard.press('ArrowRight');
      await expect(page).toHaveURL(new RegExp(`part=1&step=${screens - 1}$`));
      await expect(stage(page)).toHaveAttribute('data-kind', 'end');
      await next(page).click();
      await expect(page).toHaveURL(/part=2(&step=0)?$/);
      await expect(stage(page)).toHaveAttribute('data-kind', 'open');
      await page.getByRole('button', { name: 'Back' }).click();
      await expect(stage(page)).toHaveAttribute('data-kind', 'end');
    });

    test('Tab order inside the stage runs top bar, controls, Back, then Next', async ({ page }) => {
      await open(page, '?part=1&step=2', 'ayah');
      await page.locator('section[tabindex="-1"]').focus();
      const names: string[] = [];
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        names.push(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''));
        if (names.at(-1) === 'Next') break;
      }
      const at = (name: string) => names.indexOf(name);
      expect(at('Close')).toBeGreaterThanOrEqual(0);
      expect(at('Close')).toBeLessThan(at('Back'));
      expect(at('Back')).toBeLessThan(at('Next'));
    });

    test('Escape on a direct load goes to the Journey', async ({ page }) => {
      await open(page, '');
      await page.locator('section[tabindex="-1"]').focus();
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL(/\/journey$/);
    });
  });

  test.describe('on a phone', () => {
    test.skip(({ viewport }) => (viewport?.width ?? 0) >= 768, 'swipe is the phone gesture');

    test('has no horizontal overflow or violations, and a left swipe moves on', async ({ page }) => {
      test.slow();
      await open(page, '?part=4&step=2', 'map');
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      await axe(page);
      await open(page, '?part=6&step=3', 'final');
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      await axe(page);
      await open(page, '');
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      await axe(page);
      const box = await stage(page).boundingBox();
      expect(box).not.toBeNull();
      const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
      await page.locator('section[tabindex="-1"]').dispatchEvent('pointerdown', {
        pointerType: 'touch',
        clientX: 300,
        clientY: y,
      });
      await page.locator('section[tabindex="-1"]').dispatchEvent('pointerup', {
        pointerType: 'touch',
        clientX: 60,
        clientY: y,
      });
      await expect(page).toHaveURL(/part=1&step=1$/);
    });
  });
});
