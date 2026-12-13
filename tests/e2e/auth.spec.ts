import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Locator, type Page, test } from '@playwright/test';

// Signs in against the mocked Quran ID (tests/e2e/mock-qf, D-045), which `playwright.config.ts`
// starts and points `pnpm dev` at. The mock holds one reader, so this file runs serially and resets
// it before every test. Copy is read from content/ so no wording is typed here.
const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as {
  account: Record<
    | 'signInButton'
    | 'signOutButton'
    | 'syncTitle'
    | 'syncBringButton'
    | 'syncCloseButton'
    | 'syncBookmarkOne'
    | 'syncResultDone'
    | 'toastSignedIn'
    | 'toastExpired'
    | 'toastSignedOut',
    string
  >;
  nav: { profile: string };
  surah: Record<
    | 'bookmarkAyahAria'
    | 'removeBookmarkAyahAria'
    | 'reflectionSaveButton'
    | 'reflectionSavedButton'
    | 'reflectionSaveNote',
    string
  >;
  profile: Record<
    | 'tabBookmarks'
    | 'tabSettings'
    | 'bookmarkRemoveAria'
    | 'settingReadingGoal'
    | 'goalOptionSurah'
    | 'goalOptionMonths'
    | 'goalOptionOwn'
    | 'goalMonthsMore'
    | 'goalFromQuranId'
    | 'goalReplaceConfirm'
    | 'goalReplaceButton'
    | 'goalRemoveConfirm'
    | 'goalRemoveButton'
    | 'goalKeepButton'
    | 'goalSavedQuranId'
    | 'yearLineOneDay',
    string
  >;
};

const MOCK = 'http://localhost:4010';
const APP = 'http://localhost:3000';
const MOCK_HOST = new URL(MOCK).host;
const VERSE = '68:4';
const OTHER_VERSE = '68:1';
const SURAH = VERSE.split(':')[0];
const FIRST_NAME = 'Sara';
/** How long the mock holds a bookmark list, to race the reader's first load. */
const BOOKMARKS_DELAY_MS = 4000;
/** Holds the first sync check through a sign-out: well under a toast's 4 s, so "Signed out" is still up. */
const SIGN_OUT_DELAY_MS = 2000;
/** Room for a few held lists in a row on a busy dev server. */
const SLOW_MS = 30_000;

interface MockGoal {
  id: string;
  type: string;
  amount: string;
  duration: number;
}

interface MockActivity {
  timezone: string;
  body: { type: string; seconds: number; ranges: string[]; mushafId: number; date?: string };
}

interface MockState {
  activity: MockActivity[];
  notes: { id: string; body: string; ranges: string[] }[];
  bookmarks: string[];
  revoked: number;
  goal: MockGoal | null;
}

async function control(request: APIRequestContext, body: Record<string, unknown>): Promise<MockState> {
  const response = await request.post(`${MOCK}/__control`, { data: body });
  expect(response.ok()).toBe(true);
  return (await response.json()) as MockState;
}

const mockState = (request: APIRequestContext) => control(request, {});

const fill = (template: string, key: string) => template.replace('{key}', key);

/** Days Quran ID spreads the whole Quran over for "In N months" (D-056). */
const DAYS_PER_MONTH = 30;
/** Where the months stepper starts. */
const MONTHS_DEFAULT = 6;
/** A goal made on quran.com: time, not a range. */
const QURAN_COM_GOAL = { type: 'QURAN_TIME', amount: '600' };

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

function toast(page: Page, message: string): Locator {
  return page.getByRole('status').filter({ hasText: message });
}

/** The Profile link the nav shows at this width: the bar's avatar, or the phone tab bar's tab. */
function profileLink(page: Page): Locator {
  return page.getByRole('link', { name: copy.nav.profile, exact: true }).filter({ visible: true });
}

/** The box the icon and the initials share, so a swap between them never moves the nav. */
function badge(page: Page): Locator {
  return profileLink(page).locator('[data-size]').first();
}

/** Bookmarks a verse on the reader. The click needs the page hydrated, so it is retried until it takes. */
async function bookmark(page: Page, key: string) {
  const add = page.getByRole('button', { name: fill(copy.surah.bookmarkAyahAria, key), exact: true });
  const saved = page.getByRole('button', { name: fill(copy.surah.removeBookmarkAyahAria, key), exact: true });
  await expect(async () => {
    if (await add.isVisible()) await add.click();
    await expect(saved).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 });
  }).toPass();
  return saved;
}

/** Signs in from `/profile`, which is where `/callback` lands again. */
async function signIn(page: Page) {
  await page.goto('/profile');
  const back = page.waitForResponse((response) => new URL(response.url()).pathname === '/callback');
  await page.getByRole('link', { name: copy.account.signInButton }).click();
  await back;
  await page.waitForURL(/\/profile$/);
}

const signOutButton = (page: Page) => page.getByRole('button', { name: copy.account.signOutButton });

/** Adds a bookmark through our own API with the browser's session, as a page from `origin` would. */
function postBookmark(page: Page, key: string, origin: string) {
  return page.context().request.post('/api/user/bookmarks', {
    headers: { origin, 'content-type': 'application/json' },
    data: { key },
  });
}

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page, request }) => {
  await control(request, { reset: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('sign-in goes to the mocked Quran ID', async ({ request }) => {
  const response = await request.get('/api/auth/login', { maxRedirects: 0 });
  expect(response.status()).toBe(302);
  const host = new URL(response.headers().location ?? '', 'http://invalid').host;
  expect(
    host,
    'Stop your own `pnpm dev` and rerun: the e2e dev server must run against the mocked Quran ID.',
  ).toBe(MOCK_HOST);
});

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

for (const viewport of VIEWPORTS) {
  test.describe(`at ${viewport.width}`, () => {
    test.use({ viewport });

    test('signed out, the profile offers sign-in and the nav shows the Profile icon', async ({ page }) => {
      await page.goto('/profile');
      await expect(page.getByRole('link', { name: copy.account.signInButton })).toBeVisible();
      await expect(badge(page).locator('svg')).toBeVisible();
      await expect(badge(page)).toHaveText('');
      await axe(page);
    });

    test('a bookmark made signed out is offered after sign-in and brought across', async ({
      page,
      request,
    }) => {
      await page.goto(`/quran/${SURAH}`);
      await bookmark(page, VERSE);

      await signIn(page);
      const sheet = page.getByRole('dialog', { name: copy.account.syncTitle });
      // It waits for `/me` and then three Quran ID reads in a row, slow on a busy dev server.
      await expect(sheet).toBeVisible({ timeout: 15_000 });
      await expect(sheet).toContainText(copy.account.syncBookmarkOne);
      await expect(toast(page, copy.account.toastSignedIn)).toHaveCount(0);
      await axe(page);

      await sheet.getByRole('button', { name: copy.account.syncBringButton }).click();
      const [donePrefix = ''] = copy.account.syncResultDone.split('{items}');
      await expect(sheet).toContainText(donePrefix);
      await expect(sheet).toContainText(copy.account.syncBookmarkOne);
      await expect(toast(page, copy.account.toastSignedIn)).toHaveCount(0);

      await sheet.getByRole('button', { name: copy.account.syncCloseButton }).last().click();
      await expect(sheet).toBeHidden();
      // The sign-in toast was held for the sheet, and shows once it has closed.
      await expect(toast(page, copy.account.toastSignedIn)).toBeVisible();
      expect((await mockState(request)).bookmarks).toEqual([VERSE]);
    });

    test('signed in, the nav shows the initial in the icon box', async ({ page }) => {
      await page.goto('/profile');
      await expect(badge(page).locator('svg')).toBeVisible();
      const iconBox = await badge(page).boundingBox();

      await signIn(page);
      await expect(signOutButton(page)).toBeVisible();
      await expect(badge(page)).toHaveText(FIRST_NAME.charAt(0));
      expect(await badge(page).boundingBox()).toEqual(iconBox);
      await axe(page);
    });

    test('a bookmark on the reader goes to Quran ID and stays, even made while the list loads', async ({
      page,
      request,
    }) => {
      test.slow();
      await signIn(page);
      await expect(signOutButton(page)).toBeVisible();
      // One bookmark already on the account: it showing later proves the reader's list was applied.
      expect((await postBookmark(page, OTHER_VERSE, APP)).ok()).toBe(true);
      // Held long enough that the click below lands before the reader's first list does.
      await control(request, { delayBookmarksMs: BOOKMARKS_DELAY_MS });
      let loaded = false;
      // The reader's own first read: the first list asked for by the reader's page.
      const firstLoad = page
        .waitForResponse(
          (response) =>
            new URL(response.url()).pathname === '/api/user/bookmarks' &&
            response.request().method() === 'GET' &&
            (response.request().headers().referer ?? '').includes(`/quran/${SURAH}`),
          { timeout: SLOW_MS },
        )
        .then(() => {
          loaded = true;
        });
      await page.goto(`/quran/${SURAH}`);
      const saved = await bookmark(page, VERSE);
      expect(loaded).toBe(false);

      await firstLoad;
      await expect(
        page.getByRole('button', { name: fill(copy.surah.removeBookmarkAyahAria, OTHER_VERSE), exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      await expect(saved).toHaveAttribute('aria-pressed', 'true');
      await expect
        .poll(async () => (await mockState(request)).bookmarks, { timeout: SLOW_MS })
        .toEqual([OTHER_VERSE, VERSE]);
      await expect(saved).toHaveAttribute('aria-pressed', 'true');

      await control(request, { delayBookmarksMs: 0 });
      await page.reload();
      await expect(saved).toHaveAttribute('aria-pressed', 'true');
    });

    test('cached pages never carry the signed-in reader', async ({ page }) => {
      await signIn(page);
      await expect(signOutButton(page)).toBeVisible();
      const cookies = await page.context().cookies();
      expect(cookies.map((cookie) => cookie.name)).toContain('rv_session');

      for (const path of ['/today', '/quran']) {
        const response = await page.context().request.get(path);
        expect(response.ok()).toBe(true);
        expect(await response.text()).not.toContain(FIRST_NAME);
        expect(response.headers()['set-cookie']).toBeUndefined();
      }
    });

    test('a session that cannot be refreshed signs out, and the reader keeps bookmarking here', async ({
      page,
      request,
    }) => {
      // A one-second token is already inside the app's refresh margins, so `/me` refreshes at once
      // and the mock refuses it twice.
      await control(request, { expiresIn: 1, failRefresh: true });
      await signIn(page);
      await expect(toast(page, copy.account.toastExpired)).toBeVisible();
      await expect(page.getByRole('link', { name: copy.account.signInButton })).toBeVisible();
      await expect(badge(page).locator('svg')).toBeVisible();
      await expect(badge(page)).toHaveText('');

      await page.goto(`/quran/${SURAH}`);
      const saved = await bookmark(page, VERSE);
      await page.reload();
      await expect(saved).toHaveAttribute('aria-pressed', 'true');
      expect((await mockState(request)).bookmarks).toEqual([]);
    });

    test('a write from another origin is refused', async ({ page, request }) => {
      await signIn(page);
      await expect(signOutButton(page)).toBeVisible();
      const response = await postBookmark(page, VERSE, 'https://example.com');
      expect(response.status()).toBe(403);
      expect((await mockState(request)).bookmarks).toEqual([]);
    });

    test('sign out says so and ends the session, even during the first sync check', async ({
      page,
      request,
    }) => {
      test.slow();
      // Something on this device to bring, or the check never asks Quran ID at all.
      await page.goto(`/quran/${SURAH}`);
      await bookmark(page, VERSE);
      // The first sync check holds the sign-in toast; slowing it keeps it running through the sign-out.
      await control(request, { delayBookmarksMs: SIGN_OUT_DELAY_MS });
      await signIn(page);
      const checkRead = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/user/bookmarks' && response.request().method() === 'GET',
        { timeout: SLOW_MS },
      );
      await expect(toast(page, copy.account.toastSignedIn)).toHaveCount(0);
      await signOutButton(page).click();
      await expect(toast(page, copy.account.toastSignedOut)).toBeVisible();
      await expect(page.getByRole('link', { name: copy.account.signInButton })).toBeVisible();

      // Once the check's read is back, the held "signed in" has had every chance to appear. Only its
      // absence is checked: "Signed out" may have timed out by then on a slow run.
      await checkRead;
      await expect(toast(page, copy.account.toastSignedIn)).toHaveCount(0);

      const me = await page.context().request.get('/api/auth/me');
      expect(await me.json()).toEqual({ signedIn: false });
      expect((await mockState(request)).revoked).toBe(1);
    });

    test('with no first name the nav keeps the Profile icon', async ({ page, request }) => {
      await control(request, { firstName: null });
      await signIn(page);
      await expect(signOutButton(page)).toBeVisible();
      await expect(badge(page).locator('svg')).toBeVisible();
      await expect(badge(page)).toHaveText('');
    });
  });
}

/** Signs in, then opens Settings, where the reading goal row is. */
async function openGoal(page: Page) {
  await signIn(page);
  await expect(signOutButton(page)).toBeVisible();
  await page.getByRole('tab', { name: copy.profile.tabSettings, exact: true }).click();
  const row = page.getByRole('radiogroup', { name: copy.profile.settingReadingGoal });
  await expect(row).toBeVisible();
  return row;
}

const goalLine = (page: Page, message: string) => page.getByRole('status').filter({ hasText: message });

test('a months goal goes to Quran ID as one range goal, and the stepper sends its last value', async ({
  page,
  request,
}) => {
  const row = await openGoal(page);
  await row
    .getByRole('radio', { name: copy.profile.goalOptionMonths.replace('{n}', String(MONTHS_DEFAULT)) })
    .click();
  await expect(goalLine(page, copy.profile.goalSavedQuranId)).toBeVisible();

  const more = page.getByRole('button', { name: copy.profile.goalMonthsMore });
  await more.click();
  await more.click();
  const months = MONTHS_DEFAULT + 2;
  await expect
    .poll(async () => (await mockState(request)).goal, { timeout: SLOW_MS })
    .toMatchObject({ type: 'QURAN_RANGE', amount: '1:1-114:6', duration: months * DAYS_PER_MONTH });
  await expect(goalLine(page, copy.profile.goalSavedQuranId)).toBeVisible();
});

test('a goal from quran.com is shown, kept unless the reader replaces it, and removed only on Remove', async ({
  page,
  request,
}) => {
  const seeded = (await control(request, { goal: QURAN_COM_GOAL })).goal;
  const row = await openGoal(page);
  await expect(page.getByText(copy.profile.goalFromQuranId)).toBeVisible();

  await row.getByRole('radio', { name: copy.profile.goalOptionSurah }).click();
  await expect(goalLine(page, copy.profile.goalReplaceConfirm)).toBeVisible();
  await page.getByRole('button', { name: copy.profile.goalKeepButton }).click();
  await expect(goalLine(page, copy.profile.goalReplaceConfirm)).toHaveCount(0);
  await expect(page.getByText(copy.profile.goalFromQuranId)).toBeVisible();
  expect((await mockState(request)).goal).toEqual(seeded);

  await row.getByRole('radio', { name: copy.profile.goalOptionOwn }).click();
  await expect(goalLine(page, copy.profile.goalRemoveConfirm)).toBeVisible();
  await page.getByRole('button', { name: copy.profile.goalRemoveButton }).click();
  await expect.poll(async () => (await mockState(request)).goal, { timeout: SLOW_MS }).toBeNull();
  await expect(goalLine(page, copy.profile.goalSavedQuranId)).toBeVisible();
});

test('a Favorites bookmark removed in Profile disappears and stays gone after a reload', async ({
  page,
  request,
}) => {
  await signIn(page);
  await expect(signOutButton(page)).toBeVisible();
  expect((await postBookmark(page, VERSE, APP)).ok()).toBe(true);

  await page.getByRole('tab', { name: copy.profile.tabBookmarks, exact: true }).click();
  const item = page.getByRole('tabpanel').locator(`[data-bookmark-open="${VERSE}"]`);
  await expect(item).toBeVisible({ timeout: SLOW_MS });

  await page.getByRole('button', { name: fill(copy.profile.bookmarkRemoveAria, VERSE), exact: true }).click();
  await expect(item).toHaveCount(0);
  await expect.poll(async () => (await mockState(request)).bookmarks, { timeout: SLOW_MS }).toEqual([]);

  await page.reload();
  await expect(page.getByRole('tab', { name: copy.profile.tabBookmarks, exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(item).toHaveCount(0);
});

/** Al-Ikhlas: short enough to read in one visit. */
const SHORT = { surah: 112, ayahs: 4 };
/** Longer than an ayah must stay in view to count. */
const READ_AYAH_MS = 1800;
/** Room for signing in and several seconds of reading, yet short enough for a hang to fail fast. */
const READING_TEST_MS = 60_000;
const STEP_MS = 10_000;

/** Reads a surah as a person would: each ayah in view for a moment, in order. */
async function read(page: Page, ayahs: number) {
  for (let ayah = 1; ayah <= ayahs; ayah += 1) {
    await page.locator(`#ayah-${ayah}`).evaluate((row) => row.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(READ_AYAH_MS);
  }
}

/** Scrolling down slides the nav away, so a reader scrolls up a little to reach it. */
async function leaveForProfile(page: Page) {
  await page.evaluate(() => window.scrollBy(0, -200));
  await profileLink(page).click({ timeout: STEP_MS });
  await page.waitForURL(/\/profile$/, { timeout: STEP_MS });
}

/** Opens a surah and waits until the reader is ready, as the account or as this device. */
async function openSurah(page: Page, surah: number) {
  await page.goto(`/quran/${surah}`);
  await bookmark(page, `${surah}:1`);
}

/** Every activity write the browser sent our server, from now on. */
function activityWrites(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/user/activity-days' && request.method() === 'POST')
      sent.push(request.postData() ?? '');
  });
  return sent;
}

test('a signed-in reader reads a short surah, and it reaches the account once', async ({ page, request }) => {
  test.setTimeout(READING_TEST_MS);
  await signIn(page);
  await expect(signOutButton(page)).toBeVisible();
  const sent = activityWrites(page);
  await openSurah(page, SHORT.surah);
  await read(page, SHORT.ayahs);
  await leaveForProfile(page);

  await expect.poll(async () => (await mockState(request)).activity.length, { timeout: SLOW_MS }).toBe(1);
  const [write] = (await mockState(request)).activity;
  expect(write?.body).toEqual({
    type: 'QURAN',
    seconds: expect.any(Number),
    ranges: [`${SHORT.surah}:1-${SHORT.surah}:${SHORT.ayahs}`],
    mushafId: 2,
  });
  expect(write?.body.seconds).toBeGreaterThanOrEqual(Math.floor((READ_AYAH_MS * SHORT.ayahs) / 1000));
  expect(write?.timezone).toBe(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  expect(sent).toHaveLength(1);

  // The surah may also be marked read on this device: its ayahs still count once.
  const line = copy.profile.yearLineOneDay
    .replace('{ayahs}', String(SHORT.ayahs))
    .replace('{year}', String(new Date().getFullYear()));
  await expect(page.getByText(line, { exact: true })).toBeVisible({ timeout: SLOW_MS });
});

test('closing the page still sends what was read', async ({ page, request }) => {
  test.setTimeout(READING_TEST_MS);
  await signIn(page);
  await expect(signOutButton(page)).toBeVisible();
  await openSurah(page, SHORT.surah);
  await read(page, 1);
  await page.goto('about:blank');
  await expect.poll(async () => (await mockState(request)).activity.length, { timeout: SLOW_MS }).toBe(1);
});

test('signed out, reading sends nothing', async ({ page, request }) => {
  test.setTimeout(READING_TEST_MS);
  const sent = activityWrites(page);
  await openSurah(page, SHORT.surah);
  await read(page, SHORT.ayahs);
  await leaveForProfile(page);
  await expect(page.getByRole('link', { name: copy.account.signInButton })).toBeVisible();
  expect(sent).toEqual([]);
  expect((await mockState(request)).activity).toEqual([]);
});

test('a Quran Foundation failure is invisible, and the reading goes with the next send', async ({
  page,
  request,
}) => {
  test.setTimeout(READING_TEST_MS);
  await control(request, { failActivity: 500 });
  await signIn(page);
  await expect(signOutButton(page)).toBeVisible();
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await openSurah(page, SHORT.surah);
  // The bookmark's own toast leaves first, so any other one would be about the failure.
  await expect(page.getByRole('status').filter({ hasText: /\S/ })).toHaveCount(0, { timeout: SLOW_MS });
  await read(page, 2);

  const hide = (state: 'hidden' | 'visible') =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  const refused = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/user/activity-days' &&
      response.request().method() === 'POST',
  );
  await hide('hidden');
  expect((await refused).status()).toBe(503);
  await hide('visible');
  await expect(page.getByRole('status').filter({ hasText: /\S/ })).toHaveCount(0);
  await expect(page.locator('#ayah-1')).toBeVisible();
  expect((await mockState(request)).activity).toEqual([]);

  await control(request, { failActivity: 0 });
  await read(page, SHORT.ayahs);
  await hide('hidden');
  await expect.poll(async () => (await mockState(request)).activity.length, { timeout: SLOW_MS }).toBe(1);
  expect((await mockState(request)).activity[0]?.body.ranges).toEqual([
    `${SHORT.surah}:1-${SHORT.surah}:${SHORT.ayahs}`,
  ]);
  expect(errors).toEqual([]);
});

test('a reflection is saved to Quran ID, says so, and is there after a reload', async ({ page, request }) => {
  await signIn(page);
  await expect(signOutButton(page)).toBeVisible();
  await page.goto(`/quran/${SHORT.surah}#note-1`);
  const box = page.locator('#reader-note');
  await box.fill('He is One, and that is enough.', { timeout: SLOW_MS });
  await page.getByRole('button', { name: copy.surah.reflectionSaveButton, exact: true }).click();
  const saved = page.getByRole('button', { name: copy.surah.reflectionSavedButton, exact: true });
  await expect(saved).toBeVisible();
  await expect(page.locator('#reader-note-status')).toHaveText(copy.surah.reflectionSaveNote);
  expect((await mockState(request)).notes).toHaveLength(1);

  await page.reload();
  await expect(box).toHaveValue('He is One, and that is enough.', { timeout: SLOW_MS });
  await expect(saved).toBeVisible();
  await box.fill('He is One, and that is enough for me.');
  await expect(saved).toHaveCount(0);
});
