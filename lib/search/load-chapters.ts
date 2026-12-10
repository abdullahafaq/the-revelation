import 'server-only';
import { getChapters } from '@/lib/qf/content';
import type { SearchChapter } from './types';

/** Live surah names and meanings from QF Content API (never stored on disk, D-023). */
export async function loadSearchChapters(): Promise<SearchChapter[]> {
  const chapters = await getChapters();
  return chapters.map((c) => ({
    number: c.number,
    name: c.nameSimple,
    arabic: c.nameArabic,
    meaning: c.nameTranslated,
    versesCount: c.versesCount,
    place: c.revelationPlace,
  }));
}
