// Writes lib/quran/meta.json from the Quran Foundation API: `pnpm qf:snapshot`. Structural
// metadata only (ayah counts, place, order, pages, juz and its ranges): no names, never Quran text. content:check bounds-checks
// every verse key against it. Re-run only if QF's metadata changes; commit the result.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getChapters, getJuzs } from '../lib/qf/content.ts';
import { setQfCredentials } from '../lib/qf/env.ts';
import { type ChapterMeta, quranMetaSchema } from '../lib/quran/meta.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
process.loadEnvFile(join(root, '.dev.vars'));
const { QF_CLIENT_ID: clientId, QF_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) throw new Error('QF_CLIENT_ID and QF_CLIENT_SECRET must be in .dev.vars');
setQfCredentials({ clientId, clientSecret });

const [chapters, juzs] = await Promise.all([getChapters(), getJuzs()]);

const meta: ChapterMeta[] = chapters.map((chapter) => ({
  number: chapter.number,
  versesCount: chapter.versesCount,
  revelationPlace: chapter.revelationPlace,
  revelationOrder: chapter.revelationOrder,
  bismillahPre: chapter.bismillahPre,
  pages: chapter.pages,
  juz: juzs.filter((juz) => juz.ranges.some((r) => r.surah === chapter.number)).map((juz) => juz.number),
}));

const file = quranMetaSchema.parse({
  source: 'Quran Foundation Content API v4 (/chapters, /juzs)',
  fetched: new Date().toISOString().slice(0, 10),
  chapters: meta,
  juzs: juzs.map((juz) => ({ number: juz.number, ranges: juz.ranges })),
});
writeFileSync(join(root, 'lib/quran/meta.json'), `${JSON.stringify(file, null, 2)}\n`);
const ayahs = meta.reduce((sum, chapter) => sum + chapter.versesCount, 0);
console.log(`wrote lib/quran/meta.json: ${meta.length} chapters, ${ayahs} ayahs, ${juzs.length} juz`);
