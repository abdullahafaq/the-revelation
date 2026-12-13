import searchData from '../../content/search.json';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import { HIDDEN_PAGES, isHiddenPath } from './hidden-pages.ts';

/** Real top-level route segments that short links must never shadow (D-145). */
const RESERVED_ROOTS = new Set<string>([
  ...Object.values(HIDDEN_PAGES).map((p) => p.slice(1)),
  'recite',
  'search',
  'sources',
  'features',
  'privacy',
  'welcome',
  'callback',
  'styleguide',
  'api',
  'cached',
  '_next',
  '_not-found',
  'images',
  'ort',
  'og',
  'icons',
  'fonts',
  'opengraph-image',
]);

const ALIASES: Record<string, number> = searchData.aliases;
const CHAPTER_AYAH_COUNT = new Map(getChapterMeta().map((c) => [c.number, c.versesCount]));
const JUZ_FIRST_AYAH = new Map(
  getJuzMeta().map((j) => [j.number, j.ranges[0] ? `${j.ranges[0].surah}:${j.ranges[0].from}` : '1:1']),
);

const VERSE_COLON_RE = /^\/(\d{1,3}):(\d{1,3})$/;
const VERSE_SLASH_RE = /^\/(\d{1,3})\/(\d{1,3})$/;
const JUZ_RE = /^\/juz\/(\d{1,2})$/i;
const PAGE_RE = /^\/page\/(\d{1,3})$/i;
const SLUG_RE = /^\/([a-z][a-z-]{1,30})$/i;

function validVerseRedirect(surah: number, ayah: number): string | null {
  const max = CHAPTER_AYAH_COUNT.get(surah);
  if (!max || ayah < 1 || ayah > max) return null;
  return `/quran/${surah}#ayah-${ayah}`;
}

function normaliseSurahSlug(raw: string): string {
  const lower = raw.toLowerCase();
  // Strip common Arabic definite-article prefixes (al-, ar-, as-, ash-, at-, an-, ad-, az-).
  const stripped = lower.replace(/^(?:al|ar|as|ash|at|an|ad|az)-/, '');
  return stripped.replace(/[^a-z]/g, '');
}

/**
 * Resolves a short-link pathname to its canonical destination (308 redirect in `proxy.ts`),
 * or returns `null` if it is a real route, static file, or unknown path.
 */
export function resolveShortLink(pathname: string): string | null {
  if (!pathname || pathname === '/' || pathname.includes('.') || isHiddenPath(pathname)) {
    return null;
  }

  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const firstSegment = clean.slice(1).split('/')[0]?.toLowerCase() ?? '';
  if (RESERVED_ROOTS.has(firstSegment)) return null;

  // /2:255
  const colonMatch = VERSE_COLON_RE.exec(clean);
  if (colonMatch) {
    return validVerseRedirect(Number(colonMatch[1]), Number(colonMatch[2]));
  }

  // /2/255
  const slashMatch = VERSE_SLASH_RE.exec(clean);
  if (slashMatch) {
    return validVerseRedirect(Number(slashMatch[1]), Number(slashMatch[2]));
  }

  // /juz/30 -> first ayah of that juz
  const juzMatch = JUZ_RE.exec(clean);
  if (juzMatch) {
    const juz = Number(juzMatch[1]);
    const first = JUZ_FIRST_AYAH.get(juz);
    if (!first) return null;
    const [s, a] = first.split(':').map(Number);
    return s && a ? `/quran/${s}#ayah-${a}` : null;
  }

  // /page/602 -> /recite/mushaf?page=602
  const pageMatch = PAGE_RE.exec(clean);
  if (pageMatch) {
    const page = Number(pageMatch[1]);
    if (page < 1 || page > 604) return null;
    return `/recite/mushaf?page=${page}`;
  }

  // /kahf, /al-kahf, /mulk, /yaseen -> /quran/<n>
  const slugMatch = SLUG_RE.exec(clean);
  if (slugMatch?.[1]) {
    const direct = slugMatch[1].toLowerCase().replace(/[^a-z]/g, '');
    const surah = ALIASES[direct] ?? ALIASES[normaliseSurahSlug(slugMatch[1])];
    if (surah) return `/quran/${surah}`;
  }

  return null;
}
