import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const SILENCE = readFileSync(new URL('./fixtures/silence.wav', import.meta.url));

async function silenceAudio(page: Page) {
  await page.route('https://download.quranicaudio.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: SILENCE }),
  );
}

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test.describe('/ambient', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await silenceAudio(page);
  });

  test('lists every surah, filters them, and has no accessibility violations', async ({ page }) => {
    test.slow();
    await page.goto('/ambient');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const all = page.getByRole('region', { name: 'All surahs' });
    await expect(all.getByRole('listitem')).toHaveCount(114);
    await axe(page);
    await expect(async () => {
      await all.getByRole('searchbox').fill('67');
      await expect(all.getByRole('listitem')).toHaveCount(1, { timeout: 1000 });
    }).toPass();
    await expect(all.getByRole('button', { name: 'Play Al-Mulk' })).toBeVisible();
  });

  test('plays a card in place, goes on to the queue, and Exit returns to the card', async ({ page }) => {
    test.slow();
    await page.goto('/ambient');
    const all = page.getByRole('region', { name: 'All surahs' });
    const add = all.getByRole('button', { name: 'Add Al-Ikhlas to Up next' });
    const added = all.getByRole('button', { name: 'Al-Ikhlas is in Up next. Remove it' });
    await expect(async () => {
      // A press is a toggle, so a retry must not undo one that landed late.
      if (!(await added.isVisible())) await add.click({ timeout: 1000 });
      await expect(added).toBeVisible({ timeout: 1000 });
    }).toPass();

    // The queue is kept on the device.
    await page.reload();
    await expect(added).toHaveAttribute('aria-pressed', 'true');

    const card = all.getByRole('button', { name: 'Play Al-Kawthar' });
    await card.click();
    const before = await page.evaluate(() => window.scrollY);
    await expect(page.getByRole('dialog', { name: /Ambient mode, Al-Kawthar/ })).toBeVisible();
    // The silent fixture lasts 3 s, so the Next card comes up and then the queued surah starts.
    await expect(page.getByRole('heading', { name: 'Next: Al-Ikhlas' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Play now' }).click();
    const next = page.getByRole('dialog', { name: /Ambient mode, Al-Ikhlas/ });
    await expect(next).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/ambient');

    // Cancel rests on the end card.
    await next.getByRole('button', { name: 'Cancel' }).click();
    await expect(next.getByRole('button', { name: 'Play again' })).toBeVisible();
    await axe(page);

    await page.keyboard.press('Escape');
    await expect(next).toBeHidden();
    await expect(card).toBeFocused();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(3);
    // The reader's own saved place is left alone.
    expect(await page.evaluate(() => localStorage.getItem('rv:v1:session'))).toBeNull();
  });

  test('a link opens ready with a Play button, and the queue can be edited inside', async ({ page }) => {
    test.slow();
    await page.goto('/ambient?surah=67');
    const dialog = page.getByRole('dialog', { name: /Ambient mode, Al-Mulk/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('p[lang="ar"]')).not.toBeEmpty();
    await expect(dialog.getByRole('button', { name: 'Play', exact: true }).first()).toBeVisible();

    await dialog.getByRole('button', { name: /^Up next/ }).click();
    const panel = dialog.getByRole('region', { name: 'Up next' });
    const search = panel.getByRole('searchbox', { name: 'Add a surah' });
    for (const name of ['Yusuf', 'Maryam']) {
      await search.fill(name);
      await panel.getByRole('button', { name: `Add ${name} to the queue` }).click();
    }
    await search.fill('');
    await panel.getByRole('button', { name: 'Move Maryam up' }).click();
    await expect(panel.getByRole('listitem')).toHaveText(['Maryam', 'Yusuf']);
    await axe(page);
    await panel.getByRole('button', { name: 'Remove Maryam from the queue' }).click();
    await expect(panel.getByRole('listitem')).toHaveText(['Yusuf']);
  });

  test('a set plays before the listener’s own queue, which the page can edit', async ({ page }) => {
    test.slow();
    await page.addInitScript(() => {
      if (!localStorage.getItem('rv:v1:ambient'))
        localStorage.setItem('rv:v1:ambient', JSON.stringify({ queue: [36, 18] }));
    });
    await page.goto('/ambient');
    const bar = page.getByRole('region', { name: 'Your queue' });
    await expect(bar).toContainText('2 surahs queued');
    await bar.getByRole('button', { name: /Edit the queue/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Your queue' });
    await expect(sheet.getByRole('listitem')).toHaveText(['Ya-Sin', 'Al-Kahf']);
    await axe(page);
    await sheet.getByRole('button', { name: 'Remove Al-Kahf from the queue' }).click();
    await expect(sheet.getByRole('listitem')).toHaveText(['Ya-Sin']);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    await page.getByRole('button', { name: 'Play Short surahs' }).click();
    const player = page.getByRole('dialog', { name: /Ambient mode/ });
    await player.getByRole('button', { name: /^Up next/ }).click();
    await expect(player.getByRole('region', { name: 'Up next' }).getByRole('listitem').last()).toHaveText(
      'Ya-Sin',
    );
  });

  test('Go to ayah, the sleep menu and Customise’s tabs work by keyboard', async ({ page }) => {
    test.slow();
    await page.goto('/ambient?surah=67');
    const dialog = page.getByRole('dialog', { name: /Ambient mode, Al-Mulk/ });
    const place = dialog.getByRole('progressbar');
    await dialog.getByRole('button', { name: /Go to ayah/ }).press('Enter');
    await axe(page);
    await dialog.getByRole('textbox', { name: /Ayah/ }).fill('99');
    await page.keyboard.press('Enter');
    // There is no ayah 99: nothing moves and the panel stays.
    await expect(place).toHaveAttribute('aria-valuenow', '1');
    await dialog.getByRole('textbox', { name: /Ayah/ }).fill('20');
    await page.keyboard.press('Enter');
    await expect(place).toHaveAttribute('aria-valuenow', '20');

    await dialog.getByRole('button', { name: 'Sleep timer' }).press('Enter');
    await expect(dialog.getByRole('menuitemradio', { name: 'Off' })).toBeFocused();
    await axe(page);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('button', { name: /Sleep timer, 1[45]:\d\d left/ })).toBeVisible();

    await dialog.getByRole('button', { name: 'Customise', exact: true }).press('Enter');
    await dialog.getByRole('tab', { name: 'Playback' }).press('ArrowRight');
    await expect(dialog.getByRole('tab', { name: 'Look' })).toHaveAttribute('aria-selected', 'true');
    // The arrow chose a tab and left the ayah alone.
    await expect(place).toHaveAttribute('aria-valuenow', '20');
    await axe(page);
  });

  test('a story opens only when asked for, and Start listening plays its surah', async ({ page }) => {
    test.slow();
    await page.goto('/ambient');
    const story = page.getByRole('dialog', { name: 'The story behind Al-Kawthar' });
    const sparkle = page.getByRole('button', { name: 'Watch the story of Al-Kawthar' });
    await expect(async () => {
      if (!(await story.isVisible())) await sparkle.click({ timeout: 1000 });
      await expect(story).toBeVisible({ timeout: 4000 });
    }).toPass();
    await axe(page);

    // Leaving it plays nothing and goes back to the same button.
    const before = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Escape');
    await expect(story).toBeHidden();
    await expect(sparkle).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);

    await sparkle.click();
    await story.getByRole('button', { name: 'Next', exact: true }).click();
    await story.getByRole('button', { name: 'Next', exact: true }).click();
    await story.getByRole('button', { name: 'Start listening' }).click();
    const player = page.getByRole('dialog', { name: /Ambient mode, Al-Kawthar/ });
    await expect(player).toBeVisible();
    await expect(story).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(player).toBeHidden();
    await expect(sparkle).toBeFocused();
  });

  test('Play and the sets never open a story, and one that cannot load leaves the page alone', async ({
    page,
  }) => {
    test.slow();
    const asked: string[] = [];
    await page.route('**/api/recite/story/**', (route) => {
      asked.push(route.request().url());
      return route.abort();
    });
    await page.goto('/ambient');
    const player = page.getByRole('dialog', { name: /Ambient mode/ });
    const start = page.getByRole('region', { name: 'Where to start' }).getByRole('button', { name: /^Play/ });
    const buttons = [
      page.getByRole('button', { name: 'Play Al-Kawthar' }),
      page.getByRole('button', { name: 'Play Short surahs' }),
      start,
    ];
    for (const button of buttons) {
      await expect(async () => {
        if (!(await player.isVisible())) await button.click({ timeout: 1000 });
        await expect(player).toBeVisible({ timeout: 1000 });
      }).toPass();
      await expect(page.getByRole('dialog')).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(player).toBeHidden();
    }
    expect(asked).toEqual([]);

    await page.getByRole('button', { name: 'Watch the story of Al-Mulk' }).click();
    await expect(page.getByText("The story couldn't load")).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('Ambient has its own text size, from 50 to 200 percent', async ({ page }) => {
    test.slow();
    await page.goto('/ambient?surah=67');
    const dialog = page.getByRole('dialog', { name: /Ambient mode, Al-Mulk/ });
    const arabic = dialog.locator('section p[lang="ar"]').first();
    await expect(arabic).not.toBeEmpty();
    await dialog.getByRole('button', { name: 'Customise', exact: true }).click();
    await dialog.getByRole('tab', { name: 'Reading' }).click();
    const size = () => arabic.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    const larger = dialog.getByRole('button', { name: /larger text/ });
    let last = await size();
    for (let zoom = 110; zoom <= 200; zoom += 10) {
      await larger.click();
      await expect(dialog.getByText(`${zoom}%`, { exact: true })).toBeVisible();
      const now = await size();
      expect(now).toBeGreaterThan(last);
      last = now;
    }
    await expect(larger).toBeDisabled();
    await axe(page);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rv:v1:prefs') ?? '{}'));
    expect(saved).toMatchObject({ ambientZoom: 200, arabicSize: 34 });
    await dialog.getByRole('button', { name: 'Back to 100%' }).click();
    await expect(dialog.getByText('100%', { exact: true })).toBeVisible();
  });

  test('says so when the words fail, with ways on', async ({ page }) => {
    await page.route('**/api/verses/**', (route) => route.abort());
    await page.goto('/ambient?surah=67');
    const dialog = page.getByRole('dialog', { name: /Ambient mode/ });
    await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 15_000 });
    await expect(dialog.getByRole('button', { name: 'Play Al-Qalam' })).toBeVisible();
    await page.unroute('**/api/verses/**');
    await dialog.getByRole('button', { name: 'Try again' }).click();
    await expect(dialog.locator('p[lang="ar"]')).not.toBeEmpty();
  });
});
