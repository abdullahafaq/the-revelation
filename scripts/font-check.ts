/**
 * Opens a built site in a real browser and fails if any Quran text isn't drawn in the Hafs font.
 * `pnpm dev` loads CSS in a different order from the production build, so run this against a
 * production build or the live site (D-154): `pnpm fonts:check [baseUrl]`.
 */
import { chromium, type Page } from '@playwright/test';

const BASE = (process.argv[2] ?? 'https://quranrevelation.org').replace(/\/$/, '');
const PAGES = [
  '/',
  '/today',
  '/quran/2',
  '/quran/67',
  '/duas',
  '/they-ask',
  '/across',
  '/questions',
  '/search?q=2:255',
  '/ambient?surah=67',
  '/recite/mushaf',
];
const VIEWPORTS = [
  { width: 1280, height: 860 },
  { width: 390, height: 844 },
];

/** Elements holding marks only QF's Quran text uses (Uthmani sukun, open tanween, waqf signs). */
function scan(page: Page) {
  return page.evaluate(() => {
    const quranMarks = /[ٖٗٞۖ-ۜۡ]/;
    const wrong = new Set<string>();
    let seen = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement;
      if (
        !el ||
        el.closest('script, style, template') ||
        !quranMarks.test(walker.currentNode.textContent ?? '')
      )
        continue;
      seen++;
      const font = getComputedStyle(el).fontFamily.split(',')[0] ?? '';
      const owner = el.closest('[lang="ar"]')?.className || el.className;
      if (!/quranHafs/i.test(font)) wrong.add(`${owner}: ${font}`);
    }
    return { seen, wrong: [...wrong] };
  });
}

const browser = await chromium.launch();
const problems: string[] = [];
for (const viewport of VIEWPORTS) {
  const page = await browser.newPage({ viewport });
  const check = async (name: string) => {
    await page.waitForTimeout(1500);
    const { seen, wrong } = await scan(page);
    console.log(
      `${wrong.length ? 'FAIL' : 'ok  '} ${viewport.width}px ${name} (${seen} pieces of Quran text)`,
    );
    problems.push(...wrong.map((w) => `${viewport.width}px ${name} · ${w}`));
    return seen;
  };
  for (const path of PAGES) {
    await page.goto(BASE + path, { waitUntil: 'load' });
    await check(path);
    if (path !== '/quran/2') continue;
    for (const view of ['Reading', 'Ambient']) {
      await page.evaluate((label) => {
        scrollTo(0, 900);
        const button = [...document.querySelectorAll('button')].find(
          (b) => b.textContent?.trim().startsWith(label) || b.getAttribute('aria-label')?.startsWith(label),
        );
        button?.click();
      }, view);
      if ((await check(`${path} ${view}`)) === 0)
        problems.push(`${viewport.width}px ${path} ${view} · found no Quran text`);
    }
  }
  await page.close();
}
await browser.close();
if (problems.length) {
  console.error(`\nQuran text in the wrong font:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('\nAll Quran text uses the Hafs font.');
