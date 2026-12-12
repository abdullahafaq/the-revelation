import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// /story reads live QF text through `pnpm dev` (.dev.vars). Recitations are swapped for generated
// silence so no test streams QF audio. No story or Quran wording is typed here: copy and image alts
// are read from content/, and screens are found by their kind, not by a fixed step number.
type Copy = {
  common: { close: string };
  story: {
    backButton: string;
    nextButton: string;
    nextPartButton: string;
    walkJourneyButton: string;
    playAria: string;
    mapAria: string;
  };
};
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as Copy;
const images = JSON.parse(
  readFileSync(new URL('../../content/images.json', import.meta.url), 'utf8'),
) as Record<string, { alt: string }>;
const parts = JSON.parse(
  readFileSync(new URL('../../content/story/parts.json', import.meta.url), 'utf8'),
) as {
  calligraphy: string;
  steps: { kind: string }[];
}[];
const { story } = copy;
const LAST = 99; // clamps to the part's last screen
const lastPart = parts.length;
// Screen 0 is the part's opener, so the part's steps start at 1.
const stepOf = (part: number, kind: string) =>
  1 + (parts[part - 1]?.steps.findIndex((s) => s.kind === kind) ?? -1);
const partWith = (kind: string) => 1 + parts.findIndex((p) => p.steps.some((s) => s.kind === kind));
const mapPrefix = story.mapAria.split('{')[0] ?? '';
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
// for the screen asked for. Scope to `main` so Next.js's transient hidden streaming template
// (`<div hidden id="S:0">`) never triggers a strict-mode collision.
async function open(page: Page, query: string, screen = 'open') {
  await page.goto(`/story${query}`);
  await expect(page.locator('main [data-story-stage]')).toHaveAttribute('data-kind', screen);
}

const stage = (page: Page) => page.locator('main [data-story-stage]');
const next = (page: Page) =>
  page.getByRole('button', { name: new RegExp(`^(${story.nextButton}|${story.nextPartButton})$`) });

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
    expect(scenes.length).toBeGreaterThanOrEqual(1);
    expect(scenes.length).toBeLessThanOrEqual(2);
  });

  test('axe is clean on a step, the key ayah, an end and the opener of a later part', async ({ page }) => {
    test.slow();
    await open(page, `?part=${partWith('step')}&step=${stepOf(partWith('step'), 'step')}`, 'step');
    await axe(page);
    await open(page, `?part=${partWith('ayah')}&step=${stepOf(partWith('ayah'), 'ayah')}`, 'ayah');
    await axe(page);
    await open(page, `?part=1&step=${LAST}`, 'end');
    await axe(page);
    await open(page, '?part=2&step=0', 'open');
    await axe(page);
  });

  test('a map screen is an image with a name, and is accessible', async ({ page }) => {
    test.slow();
    await open(page, `?part=${partWith('map')}&step=${stepOf(partWith('map'), 'map')}`, 'map');
    await expect(page.getByRole('img', { name: mapPrefix })).toBeVisible();
    await axe(page);
  });

  test('the ending shows the masked calligraphy, a play button, and Walk the Journey goes to /journey', async ({
    page,
  }) => {
    test.slow();
    await open(page, `?part=${lastPart}&step=${LAST}`, 'final');
    const alt = images[parts[lastPart - 1]?.calligraphy ?? '']?.alt ?? '';
    expect(alt).not.toBe('');
    await expect(page.getByRole('img', { name: alt })).toBeVisible();
    await expect(page.getByRole('button', { name: story.playAria })).toBeVisible();
    await axe(page);
    await page.getByRole('link', { name: story.walkJourneyButton }).click();
    await expect(page).toHaveURL(/\/journey$/);
  });

  test('the play button presses on click', async ({ page }) => {
    await page.route('**/api/audio/**', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response });
    });
    await open(page, `?part=${partWith('ayah')}&step=${stepOf(partWith('ayah'), 'ayah')}`, 'ayah');
    const play = page.getByRole('button', { name: story.playAria });
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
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
      await page.getByRole('button', { name: story.backButton }).click();
      await expect(stage(page)).toHaveAttribute('data-kind', 'end');
    });

    test('Tab order inside the stage runs top bar, controls, Back, then Next', async ({ page }) => {
      await open(page, `?part=${partWith('ayah')}&step=${stepOf(partWith('ayah'), 'ayah')}`, 'ayah');
      await page.locator('section[tabindex="-1"]').focus();
      const names: string[] = [];
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        names.push(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''));
        if (names.at(-1) === story.nextButton) break;
      }
      const at = (name: string) => names.indexOf(name);
      expect(at(copy.common.close)).toBeGreaterThanOrEqual(0);
      expect(at(copy.common.close)).toBeLessThan(at(story.backButton));
      expect(at(story.backButton)).toBeLessThan(at(story.nextButton));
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
      await open(page, `?part=${partWith('map')}&step=${stepOf(partWith('map'), 'map')}`, 'map');
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      await axe(page);
      await open(page, `?part=${lastPart}&step=${LAST}`, 'final');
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

    for (const height of [844, 664]) {
      test(`Cave Thawr at 390×${height} shows a scroll cue that disappears at the end`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height });
        await open(page, '?part=4&step=3', 'map');
        const scroller = page.locator('[data-story-scroll]');
        const cue = page.locator('[data-story-scroll-cue]');
        await expect(cue).toHaveAttribute('data-shown', 'true');
        await expect(cue).toBeVisible();
        await scroller.evaluate((el) => {
          el.scrollTop = el.scrollHeight;
        });
        await expect(cue).not.toHaveAttribute('data-shown', 'true');
      });
    }
  });
});
