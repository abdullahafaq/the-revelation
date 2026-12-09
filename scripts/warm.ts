// Visits the landing page, the hidden-route pages (/quran, /today, /journey: D-037, D-041), every feeling
// and all 114 surah pages so none is cold when someone opens it, and so entries past their 6-day revalidate
// (D-023) re-render. The API routes (verse pages, audio, tafsir, reflections) are never warmed:
// none of them is in KV (D-039).
// `pnpm warm` after a deploy; a daily GitHub Actions job (.github/workflows/warm.yml) runs it too.
// Pass another origin to warm a preview:
//   pnpm warm http://localhost:8787
import index from '../content/feelings/index.json' with { type: 'json' };
import { feelingHref } from '../lib/quran/route-params.ts';
import { SURAH_COUNT } from '../lib/quran/verse-key.ts';
import { HIDDEN_PAGES } from '../lib/routes/hidden-pages.ts';

const target = new URL(process.argv[2] ?? 'https://quranrevelation.org').origin;
const CONCURRENCY = 6;
const TIMEOUT_MS = 30_000;

const paths = [
  '/',
  ...Object.values(HIDDEN_PAGES),
  ...index.map(feelingHref),
  ...Array.from({ length: SURAH_COUNT }, (_, i) => `/quran/${i + 1}`),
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

console.log(`warmed ${done - failures.length}/${paths.length} pages on ${target}`);
for (const failure of failures) console.log(`✗ ${failure}`);
process.exitCode = failures.length === 0 ? 0 : 1;
