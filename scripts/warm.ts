// Visits the landing page, /quran and /today (D-037), all 114 surah pages and the later verse pages of long surahs
// (/api/verses/{n}/{p} for p ≥ 2, D-031) so none is cold when someone opens it, and so entries
// past their 6-day revalidate (D-023) re-render. Chapter audio is never warmed: it isn't in KV.
// `pnpm warm` after a deploy; a daily GitHub Actions job (.github/workflows/warm.yml) runs it too.
// Pass another origin to warm a preview:
//   pnpm warm http://localhost:8787
import { readFileSync } from 'node:fs';
import { quranMetaSchema } from '../lib/quran/meta.ts';
import { pagesFor } from '../lib/quran/paging.ts';
import { SURAH_COUNT } from '../lib/quran/verse-key.ts';
import { HIDDEN_PAGES } from '../lib/routes/hidden-pages.ts';

const target = new URL(process.argv[2] ?? 'https://quranrevelation.org').origin;
const CONCURRENCY = 6;
const TIMEOUT_MS = 30_000;

const meta = quranMetaSchema.parse(
  JSON.parse(readFileSync(new URL('../lib/quran/meta.json', import.meta.url), 'utf8')),
);
// Page 1 of every surah is server-rendered into /quran/{n}; only pages 2… need the route.
const versePages = meta.chapters.flatMap((chapter) =>
  Array.from(
    { length: pagesFor(chapter.versesCount) - 1 },
    (_, i) => `/api/verses/${chapter.number}/${i + 2}`,
  ),
);
const paths = [
  '/',
  ...Object.values(HIDDEN_PAGES),
  ...Array.from({ length: SURAH_COUNT }, (_, i) => `/quran/${i + 1}`),
  ...versePages,
];
const failures: string[] = [];
let done = 0;

async function visit(path: string): Promise<void> {
  try {
    const response = await fetch(target + path, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'quranrevelation-warm' },
    });
    await response.arrayBuffer();
    if (!response.ok) failures.push(`${path} ${response.status}`);
  } catch (error) {
    failures.push(`${path} ${error instanceof Error ? error.name : String(error)}`);
  }
  done++;
}

const queue = [...paths];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let path = queue.shift(); path !== undefined; path = queue.shift()) await visit(path);
  }),
);

console.log(`warmed ${done - failures.length}/${paths.length} pages and verse pages on ${target}`);
for (const failure of failures) console.log(`✗ ${failure}`);
process.exitCode = failures.length === 0 ? 0 : 1;
