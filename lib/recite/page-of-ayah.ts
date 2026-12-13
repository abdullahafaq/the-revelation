import 'server-only';
import { getVerse } from '../qf/content.ts';
import { getChapterMeta } from '../quran/chapters.ts';
import { verseKeyProblem } from '../quran/verse-key.ts';
import { parseAyahKey } from './passage.ts';

/**
 * The mushaf page an ayah is on, for `/recite/mushaf?ayah=67:3`, from QF. If QF can't say, the surah's first
 * page is the closest true answer.
 */
export async function pageOfAyah(raw: string | string[] | undefined): Promise<number | null> {
  const key = Array.isArray(raw) ? raw[0] : raw;
  const at = key ? parseAyahKey(key) : null;
  const chapters = getChapterMeta();
  const counts = new Map(chapters.map((c) => [c.number, c.versesCount]));
  if (!key || !at || verseKeyProblem(key, counts) !== null) return null;
  try {
    return (await getVerse(key, { words: false, attempts: 2 })).page;
  } catch {
    return chapters.find((c) => c.number === at.surah)?.pages[0] ?? null;
  }
}
