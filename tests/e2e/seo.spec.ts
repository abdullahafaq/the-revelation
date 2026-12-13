import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const copy = JSON.parse(readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8')) as {
  sources: Record<'title', string>;
  features: Record<'title', string>;
  privacy: Record<'title', string>;
  surah: Record<'storySectionWhen' | 'storySectionWhere' | 'storySectionWhy', string>;
};

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

test('sitemap.xml and robots.txt answer with expected routes and disallows', async ({ request }) => {
  const sitemapRes = await request.get('/sitemap.xml');
  expect(sitemapRes.status()).toBe(200);
  const sitemap = await sitemapRes.text();
  expect(sitemap).toContain('/quran/1<');
  expect(sitemap).toContain('/quran/114<');
  expect(sitemap).toContain('/journey?order=mushaf<');
  expect(sitemap).toContain('/sources<');
  expect(sitemap).toContain('/privacy<');
  expect(sitemap).not.toContain('/profile<');
  expect(sitemap).not.toContain('/search<');
  expect(sitemap).not.toContain('/api/');

  const robotsRes = await request.get('/robots.txt');
  expect(robotsRes.status()).toBe(200);
  const robots = await robotsRes.text();
  expect(robots).toMatch(/Disallow:\s*\/api\//i);
  expect(robots).toMatch(/Disallow:\s*\/profile/i);
  expect(robots).toMatch(/Disallow:\s*\/search/i);
  expect(robots).toMatch(/Disallow:\s*\/callback/i);
  expect(robots).toMatch(/Sitemap:\s*https:\/\/.*\/sitemap\.xml/i);

  const llmsRes = await request.get('/llms.txt');
  expect(llmsRes.status()).toBe(200);
  expect(await llmsRes.text()).toContain('/llms-full.txt');

  const llmsFullRes = await request.get('/llms-full.txt');
  expect(llmsFullRes.status()).toBe(200);
  const llmsFull = await llmsFullRes.text();
  for (let n = 1; n <= 114; n++) {
    expect(llmsFull).toContain(`/quran/${n})`);
  }
});

test('a surah page has its title, canonical, JSON-LD and server-rendered story headings', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/quran/96');
  await expect(page).toHaveTitle(/Surah 96/, { timeout: 15_000 });

  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(canonical).toMatch(/\/quran\/96$/);
  const ogUrl = await page.locator('meta[property="og:url"]').getAttribute('content');
  expect(ogUrl).toMatch(/\/quran\/96$/);
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(ogImage).toMatch(/opengraph-image/);
  const twitterImage = await page.locator('meta[name="twitter:image"]').getAttribute('content');
  expect(twitterImage).toMatch(/twitter-image/);

  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const parsed = scripts.flatMap((raw) => {
    const json = JSON.parse(raw) as unknown;
    return Array.isArray(json) ? json : [json];
  }) as Array<{ '@type'?: string }>;
  expect(parsed.some((node) => node['@type'] === 'Article')).toBe(true);
  expect(parsed.some((node) => node['@type'] === 'BreadcrumbList')).toBe(true);

  await expect(
    page.getByRole('heading', { level: 3, name: copy.surah.storySectionWhen, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 3, name: copy.surah.storySectionWhere, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 3, name: copy.surah.storySectionWhy, exact: true }),
  ).toBeVisible();
});

test('/sources, /features and /privacy load with one h1, canonical links and no accessibility violations', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });

  await page.goto('/sources');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.sources.title);
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(/\/sources$/);
  await axe(page);

  await page.goto('/features');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.features.title);
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(/\/features$/);
  await axe(page);

  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.privacy.title);
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(/\/privacy$/);
  await axe(page);
});

test('landing page exposes og:image and twitter:image', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(ogImage).toMatch(/opengraph-image/);
  const twitterImage = await page.locator('meta[name="twitter:image"]').getAttribute('content');
  expect(twitterImage).toMatch(/twitter-image/);
});
