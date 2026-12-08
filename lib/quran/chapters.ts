import data from './meta.json';
import { type ChapterMeta, quranMetaSchema } from './meta.ts';

const meta = quranMetaSchema.parse(data);

/** QF chapter metadata from the committed snapshot (lib/quran/meta.json), in mushaf order. */
export function getChapterMeta(): readonly ChapterMeta[] {
  return meta.chapters;
}
