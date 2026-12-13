// Writes content/surah-lengths.json: how long the default reciter takes over each surah, in whole
// seconds, read from Quran Foundation's own timings through our /api/audio route (so no key is needed).
// Run it against any running copy of the site, and again if the default reciter changes:
//   node scripts/surah-lengths.ts http://localhost:3000
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import site from '../content/site.json' with { type: 'json' };
import { SURAH_COUNT } from '../lib/quran/verse-key.ts';

const target = new URL(process.argv[2] ?? 'http://localhost:3000').origin;
const reciterId = site.quran.defaultReciterId;
const CONCURRENCY = 4;

const seconds: Record<string, number> = {};
const missing: number[] = [];

async function read(surah: number): Promise<void> {
  try {
    const response = await fetch(`${target}/api/audio/${reciterId}/${surah}`);
    const audio = (await response.json()) as { verses?: { toMs: number }[] };
    // The last ayah's end, not QF's `duration`: for surah 14 that field is 11 s short of the file.
    const end = audio.verses?.at(-1)?.toMs;
    if (!response.ok || !end || end <= 0) throw new Error('no timings');
    seconds[surah] = Math.round(end / 1000);
  } catch {
    missing.push(surah);
  }
}

const queue = Array.from({ length: SURAH_COUNT }, (_, i) => i + 1);
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let n = queue.shift(); n !== undefined; n = queue.shift()) await read(n);
  }),
);

const file = { reciterId, measured: new Date().toISOString().slice(0, 10), seconds };
const path = join(fileURLToPath(new URL('..', import.meta.url)), 'content/surah-lengths.json');
writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
console.log(`wrote ${Object.keys(seconds).length} lengths for reciter ${reciterId}`);
// A surah left out simply shows no length.
if (missing.length > 0) console.log(`not read, left out: ${missing.sort((a, b) => a - b).join(', ')}`);
