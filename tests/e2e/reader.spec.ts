import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// The reader reads live QF content through `pnpm dev` (.dev.vars); CI runs only check + build
// (D-014). Recitations are swapped for generated silence so no test streams QF audio.
const SILENCE = readFileSync(new URL('./fixtures/silence.wav', import.meta.url));
const PREFS = 'rv:v1:prefs';

async function silenceAudio(page: Page) {
  await page.route('https://download.quranicaudio.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: SILENCE }),
  );
}

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('surah reader', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('loads Al-Qalam with no accessibility violations, in Ivory and in Night', async ({ page }) => {
    // Two full axe passes over a live surah page; slower than the default under parallel load.
    test.slow();
    await page.goto('/quran/68');
    await expect(page.getByRole('heading', { level: 1, name: /Al-Qalam/ })).toBeVisible();
    await expect(page.locator('[data-ayah]')).toHaveCount(50);
    await axe(page);

    await page.evaluate((key) => {
      localStorage.setItem(key, JSON.stringify({ theme: 'night' }));
    }, PREFS);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-reader-theme', 'night');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await axe(page);
  });

  test('a full load with a saved Night theme is Night from the first frame', async ({ page }) => {
    const warnings: string[] = [];
    page.on('console', (message) => {
      if (/hydrat|script tag/i.test(message.text())) warnings.push(message.text());
    });
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ theme: 'night' }));
      const themes: (string | null)[] = [];
      Object.assign(window, { __themes: themes });
      const watch = () => {
        if (document.body) themes.push(document.documentElement.getAttribute('data-reader-theme'));
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }, PREFS);
    await page.goto('/quran/2');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const themes = await page.evaluate(() => (window as unknown as { __themes: (string | null)[] }).__themes);
    expect(themes.length).toBeGreaterThan(0);
    expect(themes.every((t) => t === 'night')).toBe(true);
    expect(warnings).toEqual([]);
  });

  test('play shows the player, and the playing verse lights up', async ({ page }) => {
    await silenceAudio(page);
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Play 68:3', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Audio player' })).toBeVisible();
    await expect(page.locator('#ayah-3')).toHaveAttribute('data-audio', /playing|paused/);
  });

  test('the round player plays and pauses, and its arrow opens the full player', async ({ page }) => {
    await silenceAudio(page);
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Play 68:3', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Audio player' })).toBeVisible();
    // The reader's own scroll down tucks the bar away; the page following the recitation never does.
    await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 40 })));
    const round = page.getByRole('group', { name: 'Audio player' });
    await round.getByRole('button', { name: /^Pause 68:/ }).click();
    await expect(round.getByRole('button', { name: /^Play 68:/ })).toBeVisible();
    await round.getByRole('button', { name: /^Play 68:/ }).click();
    await expect(round.getByRole('button', { name: /^Pause 68:/ })).toBeVisible();
    for (const button of await round.getByRole('button').all()) {
      const box = await button.boundingBox();
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
    await axe(page);

    await round.getByRole('button', { name: 'Open the full player' }).click();
    const full = page.getByRole('region', { name: 'Audio player' });
    // Either name: the silent clip may have run out during the axe pass.
    await expect(full.getByRole('button', { name: /^(Play|Pause)$/ })).toBeFocused();
    await expect(round).toHaveCount(0);
  });

  test('Aa opens on its first setting, with word by word and theme in view', async ({ page, isMobile }) => {
    await page.goto('/quran/68');
    // The streamed page swaps its skeleton for the verses; scrolling before that loses the element.
    await expect(page.locator('[data-ayah]')).toHaveCount(50);
    await page.locator('#ayah-4').scrollIntoViewIfNeeded();
    const opener = page.getByRole('button', { name: 'Reading settings' });
    await opener.click();
    const settings = page.getByRole('dialog', { name: 'Reading settings' });
    const wordByWord = settings.getByRole('switch');
    // The mode switch is in the panel on phones only; computers have it in the bar.
    await expect(
      isMobile ? settings.getByRole('radio', { checked: true }).first() : wordByWord,
    ).toBeFocused();
    await expect(wordByWord).toBeInViewport({ ratio: 1 });
    await expect(settings.getByRole('radiogroup', { name: 'Theme' })).toBeInViewport({ ratio: 1 });

    const link = settings.getByRole('button', { name: 'Keyboard shortcuts' });
    if (isMobile) {
      await expect(link).toBeHidden();
      return;
    }
    await link.click();
    const shortcuts = page.getByRole('dialog', { name: 'Reader shortcuts' });
    await expect(shortcuts).toBeVisible();
    await expect(settings).toHaveCount(0);
    await axe(page);
    await page.keyboard.press('Escape');
    await expect(shortcuts).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('B bookmarks the verse in view, and it is still there after a reload', async ({ page }) => {
    await page.goto('/quran/68');
    const saved = page.getByRole('button', { name: 'Remove bookmark from 68:1', exact: true });
    // The shortcut needs the page hydrated; retry the key until it is (a press is a toggle, so
    // each retry starts from a page where nothing is bookmarked yet).
    await expect(async () => {
      await page.locator('body').press('b');
      await expect(saved).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 });
    }).toPass();
    await page.reload();
    await expect(saved).toBeVisible();
  });

  test('a long surah loads the next 50 ayahs as the reader scrolls', async ({ page }) => {
    await page.goto('/quran/2');
    const ayah50 = page.locator('main #ayah-50');
    await expect(ayah50).toBeVisible();
    await ayah50.scrollIntoViewIfNeeded();
    await expect(page.locator('main #ayah-51')).toBeAttached({ timeout: 15_000 });
  });

  test('when QF fails mid-scroll the loaded ayahs stay and Try again recovers', async ({ page }) => {
    await page.route('**/api/verses/2/2', (route) => route.fulfill({ status: 503, body: '' }));
    await page.goto('/quran/2');
    const ayah50 = page.locator('main #ayah-50');
    await expect(ayah50).toBeVisible();
    await ayah50.scrollIntoViewIfNeeded();
    const retry = page.getByRole('button', { name: 'Try again' });
    await expect(retry).toBeVisible();
    await expect(ayah50).toBeVisible();
    await page.unroute('**/api/verses/2/2');
    await retry.click();
    await expect(page.locator('main #ayah-51')).toBeAttached({ timeout: 15_000 });
  });

  test('a reciter without word timings falls back to a verse-level highlight', async ({ page }) => {
    await silenceAudio(page);
    await page.route('**/api/audio/**', async (route) => {
      const response = await route.fetch();
      const audio = await response.json();
      for (const verse of audio.verses) verse.words = [];
      audio.hasWordTimings = false;
      await route.fulfill({ response, json: audio });
    });
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Play 68:1', exact: true }).click();
    await expect(page.locator('#ayah-1')).toHaveAttribute('data-audio', /playing|paused/);
    await expect(page.locator('#ayah-1 [data-active]')).toHaveCount(0);
  });

  test('a recitation whose timings do not fit its file plays with no highlight', async ({ page }) => {
    await silenceAudio(page);
    await page.route('**/api/audio/**', async (route) => {
      const response = await route.fetch();
      const audio = await response.json();
      audio.timingsMatchFile = false;
      await route.fulfill({ response, json: audio });
    });
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Play 68:1', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Audio player' })).toBeVisible();
    await expect(page.locator('[data-audio="playing"]')).toHaveCount(0);
    await expect(page.locator('[data-active]')).toHaveCount(0);
  });

  test('The Moment opens only from Watch its story', async ({ page }) => {
    await page.goto('/quran/96');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const moment = page.getByRole('dialog', { name: /The story behind/ });
    await expect(moment).toBeHidden();
    await page.getByRole('button', { name: 'Watch its story' }).click();
    await expect(moment).toBeVisible();
    await axe(page);
    await page.getByRole('button', { name: 'Skip to reading' }).click();
    await expect(moment).toBeHidden();
  });

  test('the sheet shows Tafsir, Lessons and Reflections for a verse, with no violations', async ({
    page,
  }) => {
    test.slow();
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Tafsirs on 68:4', exact: true }).click();
    // The dialog's name follows the verse, so it is found by state, not by name.
    const sheet = page.locator('dialog[open]');
    const panel = sheet.getByRole('tabpanel');
    await expect(sheet.getByRole('tab', { name: 'Tafsir' })).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('p').nth(1)).toBeVisible({ timeout: 15_000 });
    await axe(page);

    await sheet.getByRole('tab', { name: 'Lessons' }).click();
    await expect(sheet.getByRole('link', { name: /on QuranReflect/ }).first()).toBeVisible({
      timeout: 15_000,
    });
    // Every link out is built by us on QuranReflect's origin and opens in a new tab.
    for (const link of await sheet.getByRole('link', { name: /QuranReflect/ }).all()) {
      await expect(link).toHaveAttribute('href', /^https:\/\/quranreflect\.com\//);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    await axe(page);

    await sheet.getByRole('tab', { name: 'Reflections' }).click();
    await expect(sheet.getByLabel('What does 68:4 say to you?')).toBeVisible();
    await sheet.getByRole('button', { name: /Next verse/ }).click();
    await expect(sheet).toHaveAccessibleName(/68:5/);
  });

  test('when QF fails the sheet shows a quiet error, and Try again recovers', async ({ page }) => {
    await page.route('**/api/tafsir/68/2', (route) =>
      route.fulfill({ status: 502, json: { error: 'upstream' } }),
    );
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Tafsirs on 68:2', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: /68:2/ });
    const retry = sheet.getByRole('button', { name: 'Try again' });
    await expect(retry).toBeVisible();
    await page.unroute('**/api/tafsir/68/2');
    await retry.click();
    await expect(retry).toBeHidden({ timeout: 15_000 });
    await expect(sheet.getByRole('tabpanel').locator('p').nth(1)).toBeVisible();
  });

  test('at 1440, the study panel docks beside the text, scrolls behind it, and switches to Words', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Tafsirs on 68:1', exact: true }).click();
    const panel = page.locator('dialog[open][data-docked]');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAccessibleName(/68:1/);
    await expect(panel.getByRole('button', { name: 'Follow along' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    // The page behind stays scrollable and interactive while the docked panel is open.
    await page.evaluate(() => window.scrollTo(0, 600));
    const scrolled = await page.evaluate(() => window.scrollY);
    expect(scrolled).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Words in 68:4', exact: true }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await expect(panel).toHaveAccessibleName(/68:4/);
    await expect(panel.getByRole('tab', { name: 'Words' })).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('[data-word-pos]').first()).toBeVisible();
    await axe(page);

    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });

  test('at 1440, Follow along respects a manual pick until the scrolled ayah changes', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/quran/2');
    await page.getByRole('button', { name: 'Tafsirs on 2:1', exact: true }).click();
    const panel = page.locator('dialog[open][data-docked]');
    await expect(panel).toBeVisible();

    // Turn Follow along on, then close the panel.
    const follow = panel.getByRole('button', { name: 'Follow along' });
    await follow.click();
    await expect(follow).toHaveAttribute('aria-pressed', 'true');
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);

    // Scroll so 2:6 is at the top of the reading area, then manually open 2:8.
    await page.locator('#ayah-6').scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: 'Tafsirs on 2:8', exact: true }).click();
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAccessibleName(/2:8/);

    // Wait past the 300 ms debounce: the manual pick (2:8) must not be overridden by 2:6.
    await page.waitForTimeout(500);
    await expect(panel).toHaveAccessibleName(/2:8/);
  });

  test('at 390, the verse sheet stays a modal bottom sheet that opens and closes', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/quran/68');
    await page.getByRole('button', { name: 'Tafsirs on 68:1', exact: true }).click();
    const sheet = page.locator('dialog[open]');
    await expect(sheet).toBeVisible();
    await expect(sheet).not.toHaveAttribute('data-docked', '');
    await axe(page);

    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });

  test('at 390, word meanings on the first word and on a wrapped line stay on screen with no horizontal scroll', async ({
    page,
    hasTouch,
  }) => {
    test.skip(hasTouch, 'the meaning opens on hover here; a touch screen opens it by playing the word');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/quran/2');
    const verse = page.locator('main #ayah-6');
    await verse.scrollIntoViewIfNeeded();
    const words = verse.locator('[data-word]');
    const count = await words.count();
    expect(count).toBeGreaterThan(3);

    // Find the first word (start of line 1) and the first word whose top sits on a wrapped line.
    const firstBox = await words.first().boundingBox();
    expect(firstBox).not.toBeNull();
    let wrappedIndex = -1;
    for (let i = 1; i < count; i++) {
      const box = await words.nth(i).boundingBox();
      if (box && firstBox && box.y > firstBox.y + firstBox.height / 2) {
        wrappedIndex = i;
        break;
      }
    }
    expect(wrappedIndex).toBeGreaterThan(0);

    for (const index of [0, wrappedIndex]) {
      const word = words.nth(index);
      await word.hover();
      const tip = word.locator('[data-word-tip]');
      await expect(tip).toBeVisible();
      const tipBox = await tip.boundingBox();
      expect(tipBox).not.toBeNull();
      if (!tipBox) continue;
      expect(tipBox.x).toBeGreaterThanOrEqual(0);
      expect(tipBox.x + tipBox.width).toBeLessThanOrEqual(390);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('Reader deep links', () => {
  test('#story opens the story sheet instead of the Moment', async ({ page }) => {
    await page.goto('/quran/96#story');
    await expect(page.getByRole('dialog')).toBeVisible();
    // The Moment is the one with "Skip to reading"; the story sheet is not it.
    await expect(page.getByRole('button', { name: 'Skip to reading' })).toHaveCount(0);
  });

  test('#note-N opens the Reflections sheet on that ayah instead of the Moment', async ({ page }) => {
    await page.goto('/quran/96#note-3');
    const sheet = page.getByRole('dialog', { name: /96:3/ });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('tab', { name: 'Reflections' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('button', { name: 'Skip to reading' })).toHaveCount(0);
    // "Write about this ayah" lands on the note box, even where the ayah fills a phone's sheet.
    await expect(sheet.getByRole('textbox')).toBeInViewport();
  });

  test('picking another translation in Aa changes the text, and it stays after a reload', async ({
    page,
  }) => {
    test.slow();
    await page.goto('/quran/2');
    // The translation line of an ayah is its paragraph that isn't the Arabic.
    const line = page.locator('main #ayah-2 p:not([lang])');
    await expect(line).not.toBeEmpty();
    const before = (await line.textContent()) ?? '';

    // The reader bar (and its Aa button) slides in once the intro scrolls away.
    await page.locator('main #ayah-3').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: 'Reading settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Reading settings' });
    await settings.getByRole('combobox', { name: 'Translation' }).selectOption({ label: 'Abdel Haleem' });
    await expect(line).not.toHaveText(before, { timeout: 15_000 });
    await expect(page.getByRole('status').filter({ hasText: 'Abdel Haleem' })).toHaveCount(0);
    await axe(page);

    await page.reload();
    await expect(line).not.toHaveText(before, { timeout: 15_000 });
  });

  test('a chosen translation that fails keeps the default text, and Try again recovers', async ({ page }) => {
    await page.goto('/quran/2');
    const line = page.locator('main #ayah-2 p:not([lang])');
    await expect(line).not.toBeEmpty();
    const fallback = (await line.textContent()) ?? '';

    await page.route('**/api/translation/**', (route) => route.fulfill({ status: 503, body: '' }));
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ translationId: 85 })), PREFS);
    await page.reload();
    const retry = page.getByRole('alert').getByRole('button', { name: 'Try again' });
    await expect(retry).toBeVisible({ timeout: 15_000 });
    await expect(line).toHaveText(fallback);

    await page.unroute('**/api/translation/**');
    await retry.click();
    await expect(line).not.toHaveText(fallback, { timeout: 15_000 });
    await expect(retry).toHaveCount(0);
  });
});

test.describe('Ambient mode', () => {
  for (const viewport of [
    { name: '1440', width: 1440, height: 900 },
    { name: '390', width: 390, height: 844 },
  ]) {
    test(`at ${viewport.name}, opens ambient, switches Painting/Plain, steps ayah, Tab reaches Exit, Esc returns focus, axe clean`, async ({
      page,
    }) => {
      test.slow();
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await silenceAudio(page);
      await page.goto('/quran/68');

      // The surah header's Ambient mode button opens it from the top of the page, at ayah 1.
      const ambientBtn = page.getByRole('button', { name: 'Ambient mode', exact: true });
      await expect(ambientBtn).toBeVisible();
      await ambientBtn.click();

      const dialog = page.getByRole('dialog', { name: /Ambient mode, Al-Qalam/ });
      await expect(dialog).toBeVisible();
      // The page behind ambient must be inert / out of the accessibility tree while open.
      // showModal makes the reader inert: its verse buttons can't take focus while ambient is open.
      const behindFocusable = await page.evaluate(() => {
        const button = document.querySelector<HTMLButtonElement>('main #ayah-1 button');
        button?.focus();
        return button !== null && document.activeElement === button;
      });
      expect(behindFocusable).toBe(false);
      await expect(page.getByRole('region', { name: 'Audio player' })).toHaveCount(0);
      // Pause right away so the 1.5 s silence fixture does not end and auto-advance mid-test.
      const pauseBtn = dialog.getByRole('button', { name: 'Pause' });
      await expect(pauseBtn).toBeVisible();
      await pauseBtn.click();
      await expect(dialog).toHaveAttribute('data-bg', 'painting');
      await expect(dialog.locator('img')).toBeVisible();
      await expect(dialog.locator('p[lang="ar"]')).not.toBeEmpty();
      await axe(page);

      // The controls tuck away after 3 s without input (the axe scan takes longer); a mouse move brings them back.
      const wake = () => page.mouse.move(viewport.width / 2, viewport.height / 2 + 7);

      // Customise: switch to Plain and back, try a backdrop, hide and show the translation.
      await wake();
      const displayBtn = dialog.getByRole('button', { name: 'Customise', exact: true });
      await displayBtn.click();
      await expect(displayBtn).toHaveAttribute('aria-expanded', 'true');
      await dialog.getByRole('tab', { name: 'Look' }).click();
      const plainBtn = dialog.getByRole('button', { name: 'Plain', exact: true });
      const paintingBtn = dialog.getByRole('button', { name: 'Painting', exact: true });
      await plainBtn.click();
      await expect(dialog).toHaveAttribute('data-bg', 'plain');
      await expect(dialog.locator('img')).toHaveCount(0);
      await axe(page);

      await paintingBtn.click();
      await expect(dialog).toHaveAttribute('data-bg', 'painting');
      await expect(dialog.locator('img')).toBeVisible();
      await dialog.getByRole('button', { name: 'Blurred', exact: true }).click();
      await expect(dialog).toHaveAttribute('data-backdrop', 'blur');
      await dialog.getByRole('tab', { name: 'Reading' }).click();
      await dialog.getByRole('button', { name: 'Hide', exact: true }).click();
      await expect(dialog.locator('p[lang="ar"] + p')).toHaveCount(0);
      await dialog.getByRole('button', { name: 'Show', exact: true }).click();
      await expect(dialog.locator('p[lang="ar"] + p')).toHaveCount(1);

      // Escape closes the options first and leaves ambient open.
      await page.keyboard.press('Escape');
      await expect(displayBtn).toHaveAttribute('aria-expanded', 'false');
      await expect(dialog).toBeVisible();

      // Step to the next ayah.
      const beforeAyah = (await dialog.locator('p[lang="ar"]').textContent()) ?? '';
      await wake();
      await dialog.getByRole('button', { name: 'Next verse' }).click();
      await expect(dialog.locator('p[lang="ar"]')).not.toHaveText(beforeAyah);

      // Re-focus dialog root and verify Tab reaches Exit first, then Esc returns focus to Ambient button.
      await dialog.focus();
      await page.keyboard.press('Tab');
      await expect(dialog.getByRole('button', { name: 'Exit ambient mode' })).toBeFocused();

      // The place in the surah is there for a screen reader too.
      await expect(dialog.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Ayah 2 of 52');

      // About opens over the player, and Escape closes it before it leaves ambient.
      await page.keyboard.press('i');
      const about = dialog.getByRole('region', { name: 'About Al-Qalam' });
      await expect(about).toBeVisible();
      await expect(about.getByRole('heading', { name: 'Tafsir · 68:2' })).toBeVisible();
      await axe(page);
      await page.keyboard.press('Escape');
      await expect(about).toHaveCount(0);

      // B bookmarks the ayah, and the button says so.
      await page.keyboard.press('b');
      await expect(dialog.getByRole('button', { name: 'Remove bookmark from 68:2' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(ambientBtn).toBeFocused();

      // Ambient has its own player: after closing it, a verse's own play button still plays and
      // tracks that verse in the reader (the bug owner hit on 10 Dec).
      await page.locator('main #ayah-1').scrollIntoViewIfNeeded();
      await page.getByRole('button', { name: 'Play 68:1', exact: true }).click();
      await expect(page.locator('#ayah-1')).toHaveAttribute('data-audio', /playing|paused/);
      await expect(page.getByRole('region', { name: 'Audio player' })).toContainText('68:1');
    });
  }

  test('a swipe moves an ayah and a tap shows or hides the controls', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'touch only');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await silenceAudio(page);
    await page.goto('/quran/67');
    await page.getByRole('button', { name: 'Ambient mode', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: /Ambient mode/ });
    await dialog.getByRole('button', { name: 'Pause' }).click();
    const place = dialog.getByRole('progressbar');
    const swipe = (from: number, to: number) =>
      dialog.evaluate(
        (el, [x1, x2]) => {
          const at = (type: string, clientX: number | undefined) =>
            el.dispatchEvent(
              new PointerEvent(type, {
                bubbles: true,
                pointerType: 'touch',
                clientX: clientX ?? 0,
                clientY: 200,
              }),
            );
          at('pointerdown', x1);
          at('pointerup', x2);
        },
        [from, to],
      );
    await swipe(300, 120);
    await expect(place).toHaveAttribute('aria-valuenow', '2');
    await swipe(120, 300);
    await expect(place).toHaveAttribute('aria-valuenow', '1');

    await page.touchscreen.tap(195, 150);
    const toggled = await dialog.getAttribute('data-idle');
    await page.touchscreen.tap(195, 150);
    await expect.poll(() => dialog.getAttribute('data-idle')).not.toBe(toggled);
  });
});
