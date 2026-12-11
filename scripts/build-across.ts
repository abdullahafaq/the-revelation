// Dev-only script to build content/across.json from the live Quran Foundation Search API (D-137).
// Writes verse keys and surah numbers ONLY — never Quran text (CLAUDE.md rule 2).
// Run: node --conditions=react-server scripts/build-across.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { setQfCredentials } from '../lib/qf/env.ts';
import { qfGet } from '../lib/qf/http.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
process.loadEnvFile(join(root, '.dev.vars'));
const { QF_CLIENT_ID: clientId, QF_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) throw new Error('QF_CLIENT_ID and QF_CLIENT_SECRET must be in .dev.vars');
setQfCredentials({ clientId, clientSecret });

const advancedSearchResponse = z.object({
  result: z.object({
    verses: z
      .array(
        z.object({
          key: z.string(),
          arabic: z.string().nullish(),
          name: z.string().nullish(),
        }),
      )
      .default([]),
  }),
  pagination: z.object({
    total_records: z.number(),
    current_page: z.number(),
    next_page: z.number().nullable(),
    total_pages: z.number(),
  }),
});

/** Strip HTML tags, Arabic diacritics, tatweel, Quranic marks, and normalise Uthmani/Imlaei forms. */
function normArabic(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/\u0670/g, 'ا')
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640\u06DF]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ءا/g, 'ا')
    .replace(/[ىئء]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

const VERSE_KEY_RE = /^(\d+):(\d+)$/;

function compareKeys(a: string, b: string): number {
  const ma = VERSE_KEY_RE.exec(a);
  const mb = VERSE_KEY_RE.exec(b);
  if (!ma || !mb) return a.localeCompare(b);
  const sa = Number(ma[1]);
  const sb = Number(mb[1]);
  if (sa !== sb) return sa - sb;
  return Number(ma[2]) - Number(mb[2]);
}

async function searchAll(query: string): Promise<Map<string, string>> {
  const hits = new Map<string, string>();
  let page: number | null = 1;
  while (page !== null && page <= 15) {
    try {
      const data: z.infer<typeof advancedSearchResponse> = await qfGet(
        '/search/api/v1/search',
        { mode: 'advanced', query, size: 50, page, get_text: 1 },
        advancedSearchResponse,
        { attempts: 3 },
      );
      for (const v of data.result.verses) {
        if (!VERSE_KEY_RE.test(v.key)) continue;
        if (!hits.has(v.key)) hits.set(v.key, normArabic(v.arabic ?? ''));
      }
      page = data.pagination.next_page;
      if (page !== null) await new Promise((r) => setTimeout(r, 150));
    } catch (error) {
      console.warn(
        `  skip page ${page} for "${query}": ${error instanceof Error ? error.message : String(error)}`,
      );
      break;
    }
  }
  return hits;
}

// 1. Calls (direct addresses)
// Check that the address phrase starts the ayah or opens a clause (e.g. after قل or و/ف/ثم).
interface CallSpec {
  id: string;
  query: string;
  /** Matches normalised Arabic where the address phrase begins the clause. */
  pattern: RegExp;
}

const CALL_SPECS: CallSpec[] = [
  {
    id: 'believers',
    query: 'يا أيها الذين آمنوا',
    pattern: /(?:^|(?:قل|وقل|فقل|و|ف|ثم|قال|قالوا|نادوا|ان)\s+)يا+\s*يها\s+الذين\s+امنوا/,
  },
  {
    id: 'mankind',
    query: 'يا أيها الناس',
    pattern: /(?:^|(?:قل|وقل|فقل|و|ف|ثم|قال)\s+)يا+\s*يها\s+الناس/,
  },
  {
    id: 'prophet',
    query: 'يا أيها النبي',
    pattern: /(?:^|(?:قل|و|ف|ثم)\s+)يا+\s*يها\s+النبي/,
  },
  {
    id: 'israel',
    query: 'يا بني إسرائيل',
    pattern: /(?:^|\s)يا\s*بني\s+اسراييل/,
  },
  {
    id: 'book',
    query: 'يا أهل الكتاب',
    pattern: /(?:^|(?:قل|وقل|و|ف|ثم)\s+)يا+\s*هل\s+الكتاب/,
  },
];

const calls = [];
for (const spec of CALL_SPECS) {
  const hits = await searchAll(spec.query);
  const keys: string[] = [];
  for (const [key, arabic] of hits) {
    if (spec.pattern.test(arabic)) keys.push(key);
  }
  keys.sort(compareKeys);
  console.log(`call ${spec.id}: ${keys.length} / ${hits.size} matched`);
  calls.push({ id: spec.id, keys });
}

// 2. Themes (10 Quranic themes)
interface ThemeSpec {
  id: string;
  queries: string[];
  /** Normalised Arabic stem/root guard so only real occurrences are kept. */
  pattern: RegExp;
  featured: string[];
}

const THEME_SPECS: ThemeSpec[] = [
  {
    id: 'sabr',
    queries: ['صبر', 'الصابرين', 'اصبر', 'اصبروا', 'صبروا'],
    pattern: /(?:صبر|صابر|اصبر|تصبر|يصبر|نصبر)/,
    featured: ['2:153', '2:155', '3:200', '39:10', '103:3'],
  },
  {
    id: 'rahmah',
    queries: ['رحمة', 'الرحمة', 'رحمتي', 'رحمته', 'ارحم'],
    pattern: /(?:رحمه|رحمت|يرحم|ارحم|ترحم|نرحم|راحم)/,
    featured: ['7:156', '6:54', '39:53', '21:107', '17:82'],
  },
  {
    id: 'tawbah',
    queries: ['توبة', 'توبوا', 'تاب', 'التواب', 'يتوب'],
    pattern: /(?:توب|تاب|يتب|تتب|نتب)/,
    featured: ['2:222', '4:17', '25:70', '39:53', '66:8'],
  },
  {
    id: 'shukr',
    queries: ['شكر', 'الشاكرين', 'اشكروا', 'تشكرون', 'شكور'],
    pattern: /(?:شكر|شاكر|شكور|اشكر|تشكر|يشكر|نشكر)/,
    featured: ['2:152', '14:7', '31:12', '27:40', '76:9'],
  },
  {
    id: 'akhirah',
    queries: ['الآخرة', 'بالآخرة', 'للآخرة'],
    pattern: /الاخره/,
    featured: ['2:201', '28:77', '87:17', '93:4', '29:64'],
  },
  {
    id: 'rizq',
    queries: ['رزق', 'رزقناكم', 'يرزق', 'الرزاق', 'رزقا'],
    pattern: /(?:رزق|رازق|يرزق|ترزق|نرزق|ارزق)/,
    featured: ['11:6', '51:58', '65:3', '2:212', '29:60'],
  },
  {
    id: 'yaqin',
    queries: ['يوقنون', 'اليقين', 'موقنين', 'يوقن'],
    pattern: /(?:يقين|يوقن|موقن|توقن|استيقن)/,
    featured: ['2:4', '15:99', '32:24', '51:20', '102:5'],
  },
  {
    id: 'dhikr',
    queries: ['اذكروا', 'ذكر الله', 'الذاكرين', 'تذكرون'],
    pattern: /(?:ذكر|اذكر|يذكر|تذكر|نذكر|ذاكر)/,
    featured: ['2:152', '13:28', '29:45', '33:41', '73:8'],
  },
  {
    id: 'jannah',
    queries: ['الجنة', 'جنات', 'جنة'],
    pattern: /(?:الجنه|جنات|جنه|جنت)/,
    featured: ['2:25', '3:133', '9:72', '32:17', '55:46'],
  },
  {
    id: 'tawakkul',
    queries: ['توكل', 'يتوكل', 'المتوكلين', 'توكلت', 'توكلوا'],
    pattern: /(?:توكل|متوكل|يتوكل|تتوكل|نتوكل)/,
    featured: ['3:159', '8:2', '9:51', '14:12', '65:3'],
  },
];

const themes = [];
for (const spec of THEME_SPECS) {
  const combined = new Map<string, string>();
  for (const q of spec.queries) {
    const hits = await searchAll(q);
    for (const [k, v] of hits) {
      if (!combined.has(k)) combined.set(k, v);
    }
  }
  const keys: string[] = [];
  for (const [key, arabic] of combined) {
    if (spec.pattern.test(arabic)) keys.push(key);
  }
  keys.sort(compareKeys);
  console.log(`theme ${spec.id}: ${keys.length} / ${combined.size} matched`);
  themes.push({ id: spec.id, keys, featured: spec.featured });
}

// 3. Openings (all 114 surahs grouped by how ayah 1 opens)
// Verified against the Arabic text of ayah 1 of every surah:
// - praise: Al-hamdu lillah (1, 6, 18, 34, 35) & Tabaraka (25, 67)
// - glorification: Subhana (17), Sabbaha (57, 59, 61), Yusabbihu (62, 64), Sabbih (87)
// - separate-letters: all 29 Muqatta'at surahs
// - oath: surahs opening with an oath (wa-... or la uqsimu)
// - command: Qul (72, 109, 112, 113, 114) & Iqra' (96)
// - question: Hal / Am / Alam / Ara'ayta / Amma (76, 78, 88, 94, 105, 107)
// - address: Ya ayyuha... (4, 5, 22, 33, 49, 60, 65, 66, 73, 74)
// - statement: all remaining surahs (narrative, condition, woe, declaration)
const openings = [
  { id: 'praise', surahs: [1, 6, 18, 25, 34, 35, 67] },
  { id: 'glorification', surahs: [17, 57, 59, 61, 62, 64, 87] },
  {
    id: 'separate-letters',
    surahs: [
      2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46,
      50, 68,
    ],
  },
  {
    id: 'oath',
    surahs: [37, 51, 52, 53, 75, 77, 79, 85, 86, 89, 90, 91, 92, 93, 95, 100, 103],
  },
  { id: 'command', surahs: [72, 96, 109, 112, 113, 114] },
  { id: 'question', surahs: [76, 78, 88, 94, 105, 107] },
  { id: 'address', surahs: [4, 5, 22, 33, 49, 60, 65, 66, 73, 74] },
  {
    id: 'statement',
    surahs: [
      8, 9, 16, 21, 23, 24, 39, 47, 48, 54, 55, 56, 58, 63, 69, 70, 71, 80, 81, 82, 83, 84, 97, 98, 99, 101,
      102, 104, 106, 108, 110, 111,
    ],
  },
];

// Sanity-check openings partition 1..114 exactly
const seen = new Set<number>();
for (const group of openings) {
  for (const n of group.surahs) {
    if (seen.has(n)) throw new Error(`duplicate surah in openings: ${n}`);
    seen.add(n);
  }
}
if (seen.size !== 114) {
  const missing = Array.from({ length: 114 }, (_, i) => i + 1).filter((n) => !seen.has(n));
  throw new Error(`openings missing surahs: ${missing.join(', ')}`);
}
console.log(`openings: ${openings.length} groups, ${seen.size} surahs verified`);

const out = {
  hero: 'scene.arafat-morning',
  calls,
  themes,
  openings,
};

const outPath = join(root, 'content/across.json');
writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${outPath}`);
