import data from './meta.json';
import { type ChapterMeta, type JuzMeta, quranMetaSchema } from './meta.ts';

const meta = quranMetaSchema.parse(data);

/** QF chapter metadata from the committed snapshot (lib/quran/meta.json), in mushaf order. */
export function getChapterMeta(): readonly ChapterMeta[] {
  return meta.chapters;
}

/** The 30 juz as surah ranges from the committed snapshot, in order. */
export function getJuzMeta(): readonly JuzMeta[] {
  return meta.juzs;
}
