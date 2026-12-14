// Validates content/ (docs/CONTENT.md). Run with `pnpm content:check`; Node runs this TypeScript
// directly, so imports carry their .ts extension.
//   --complete  a missing surah file is an error (used from M3)
//   --report    also print the writing gap report (story lines, sources, misfit years)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { z } from 'zod';
import { contentGapReport } from '../lib/content/gaps.ts';
import {
  type ContentBundle,
  checkReferences,
  type Problem,
  surahFileName,
} from '../lib/content/references.ts';
import {
  acrossSchema,
  ambientSchema,
  chaptersSchema,
  copySchema,
  duasSchema,
  errorsSchema,
  exploreSchema,
  featuresSchema,
  feelingSchema,
  feelingsIndexSchema,
  imagesSchema,
  juzNamesSchema,
  landingSchema,
  legalSchema,
  mediaSchema,
  practiseContentSchema,
  questionsSchema,
  revelationOrderSchema,
  searchContentSchema,
  shortcutsSchema,
  siteSchema,
  stageSchema,
  storyPartsSchema,
  stretchesSchema,
  surahLengthsSchema,
  surahSchema,
  theyAskSchema,
  todaySchema,
} from '../lib/content/schemas.ts';
import { ayahCounts, juzSurahs, qfRevelationOrder, quranMetaSchema } from '../lib/quran/meta.ts';
import { SURAH_COUNT, verseKeyProblem } from '../lib/quran/verse-key.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const contentDir = join(root, 'content');
const args = new Set(process.argv.slice(2));
const problems: Problem[] = [];
const seen = new Set<string>();

function load<S extends z.ZodType>(file: string, schema: S): z.infer<S> | undefined {
  seen.add(file);
  const path = join(contentDir, file);
  if (!existsSync(path)) {
    problems.push({ level: 'error', file, message: 'missing' });
    return undefined;
  }
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch (cause) {
    problems.push({ level: 'error', file, message: `not valid JSON: ${(cause as Error).message}` });
    return undefined;
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const where = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      problems.push({ level: 'error', file, message: `${where}${issue.message}` });
    }
    return undefined;
  }
  return result.data;
}

function listJson(dir: string): string[] {
  const path = join(contentDir, dir);
  return existsSync(path) ? readdirSync(path).filter((name) => name.endsWith('.json')) : [];
}

const site = load('site.json', siteSchema);
const images = load('images.json', imagesSchema);
const media = load('media.json', mediaSchema);
const landing = load('landing.json', landingSchema);
const copy = load('copy/en.json', copySchema);
const revelationOrder = load('revelation-order.json', revelationOrderSchema);
const juzNames = load('juz.json', juzNamesSchema);
const chapters = load('journey/chapters.json', chaptersSchema);
const stretches = load('journey/stretches.json', stretchesSchema);
const storyParts = load('story/parts.json', storyPartsSchema);
const stage = load('story/stage.json', stageSchema);
const duas = load('duas.json', duasSchema);
const feelingsIndex = load('feelings/index.json', feelingsIndexSchema);
const today = load('today.json', todaySchema);
const search = load('search.json', searchContentSchema);
const explore = load('explore.json', exploreSchema);
load('features.json', featuresSchema);
const theyAsk = load('they-ask.json', theyAskSchema);
load('shortcuts.json', shortcutsSchema);
const practise = load('practise.json', practiseContentSchema);
const ambient = load('ambient.json', ambientSchema);
const lengths = load('surah-lengths.json', surahLengthsSchema);
if (lengths && site && lengths.reciterId !== site.quran.defaultReciterId) {
  problems.push({
    level: 'error',
    file: 'surah-lengths.json',
    message: 'measured for another reciter; run node scripts/surah-lengths.ts',
  });
}
load('across.json', acrossSchema);
load('questions.json', questionsSchema);
load('legal.json', legalSchema);

// The error pages can't load site.json, so their file repeats these two.
const errorPages = load('errors.json', errorsSchema);
if (site && errorPages) {
  if (errorPages.siteName !== site.name) {
    problems.push({ level: 'error', file: 'errors.json', message: 'siteName is not the name in site.json' });
  }
  const reportLink = site.footerGroups.flatMap((g) => g.links).find((link) => link.id === 'report')?.href;
  if (reportLink && errorPages.report.to !== reportLink) {
    problems.push({
      level: 'error',
      file: 'errors.json',
      message: 'report.to is not the report link in site.json',
    });
  }
}

const surahs: ContentBundle['surahs'] = new Map();
for (let n = 1; n <= SURAH_COUNT; n++) {
  const file = surahFileName(n);
  if (!existsSync(join(contentDir, file))) continue;
  const surah = load(file, surahSchema);
  if (surah) surahs.set(n, surah);
}

const feelings: ContentBundle['feelings'] = new Map();
for (const name of listJson('feelings')) {
  if (name === 'index.json') continue;
  const feeling = load(`feelings/${name}`, feelingSchema);
  if (feeling) feelings.set(name.replace(/\.json$/, ''), feeling);
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}
for (const path of walk(contentDir)) {
  const file = relative(contentDir, path);
  if (!seen.has(file) && !file.endsWith('.gitkeep') && !file.endsWith('.DS_Store')) {
    problems.push({ level: 'warning', file, message: 'not a known content file, so nothing reads it' });
  }
}

// QF metadata (pnpm qf:snapshot) lets every verse key be checked against the real ayah counts.
const metaPath = join(root, 'lib/quran/meta.json');
const meta = quranMetaSchema.safeParse(JSON.parse(readFileSync(metaPath, 'utf8')));
if (!meta.success) {
  problems.push({
    level: 'error',
    file: '../lib/quran/meta.json',
    message: 'does not match its schema; re-run pnpm qf:snapshot',
  });
}

if (practise && meta.success) {
  const counts = ayahCounts(meta.data);
  for (const key of practise.quickSets.flatMap((set) => [set.from, set.to])) {
    const message = verseKeyProblem(key, counts);
    if (message) problems.push({ level: 'error', file: 'practise.json', message });
  }
}
if (practise && images && !(practise.hero in images)) {
  problems.push({ level: 'error', file: 'practise.json', message: `no image "${practise.hero}"` });
}
if (ambient && images) {
  const error = (message: string) => problems.push({ level: 'error', file: 'ambient.json', message });
  if (!(ambient.hero in images)) error(`image "${ambient.hero}" doesn't exist`);
  // Any surah can be on the Continue card, so a set never uses a painting that belongs to one.
  const ofSurahs = new Set([
    ...[...surahs.values()].map((story) => story.image),
    ...(chapters ?? []).map((chapter) => chapter.scene),
  ]);
  const sets = ambient.shelves.map((shelf) => shelf.image);
  for (const key of sets) {
    if (ofSurahs.has(key)) error(`image "${key}" is a surah's own painting; a set needs another one`);
    if (key === ambient.hero || sets.filter((other) => other === key).length > 1)
      error(`image "${key}" is used twice on the page`);
  }
  for (const key of [...ofSurahs, ...sets]) {
    if (key && !images[key]?.card) error(`image "${key}" needs a small "card" version in images.json`);
  }
}

const parsed =
  site &&
  copy &&
  images &&
  media &&
  landing &&
  revelationOrder &&
  juzNames &&
  chapters &&
  stretches &&
  storyParts &&
  stage &&
  duas &&
  feelingsIndex &&
  today &&
  search &&
  explore &&
  theyAsk;
if (parsed) {
  const bundle: ContentBundle = {
    site,
    copy,
    images,
    media,
    landing,
    revelationOrder,
    juzNames,
    surahs,
    chapters,
    stretches,
    storyParts,
    stage,
    feelingsIndex,
    feelings,
    duas,
    today,
    search,
    explore,
    theyAsk,
  };
  problems.push(
    ...checkReferences(bundle, {
      complete: args.has('--complete'),
      publicFileExists: (src) => existsSync(join(root, 'public', src)),
      ...(meta.success
        ? {
            ayahCounts: ayahCounts(meta.data),
            qfRevelationOrder: qfRevelationOrder(meta.data),
            juzSurahs: juzSurahs(meta.data),
          }
        : {}),
    }),
  );
  if (args.has('--report')) console.log(`${contentGapReport(bundle)}\n`);
}

const errors = problems.filter((p) => p.level === 'error');
const warnings = problems.filter((p) => p.level === 'warning');
for (const p of [...errors, ...warnings]) {
  console.log(`${p.level === 'error' ? '✗' : '!'} content/${p.file}: ${p.message}`);
}
console.log(
  errors.length === 0
    ? `content:check passed (${surahs.size}/${SURAH_COUNT} surahs, ${warnings.length} warnings)`
    : `content:check failed: ${errors.length} errors, ${warnings.length} warnings`,
);
process.exitCode = errors.length === 0 ? 0 : 1;
