import type { TheyAskFile } from '../content/schemas.ts';
import type { Chapter, Verse } from '../qf/types.ts';
import { getChapterMeta } from '../quran/chapters.ts';
import { parseVerseKey } from '../quran/verse-key.ts';
import type { StoryAyah } from '../story/types.ts';
import { orderTheyAskQuestions } from './order.ts';
import type { TheyAskCardData, TheyAskData, TheyAskVerseItem } from './types.ts';

export interface TheyAskBuildInput {
  theyAsk: TheyAskFile;
  revelationOrder: readonly number[];
  qf: readonly Chapter[];
  ayahs: ReadonlyMap<string, readonly Verse[]>;
}

/** Every unique verse key referenced by content/they-ask.json. */
export function theyAskVerseKeys(theyAsk: TheyAskFile): string[] {
  return [...new Set(theyAsk.questions.flatMap((q) => q.verses))];
}

/**
 * Builds the ordered list of They Ask You cards from content, revelation order, surah metadata and
 * QF verses (pure).
 */
export function buildTheyAsk({ theyAsk, revelationOrder, qf, ayahs }: TheyAskBuildInput): TheyAskData {
  const chapters = new Map(qf.map((c) => [c.number, c]));
  const metaBySurah = new Map(getChapterMeta().map((m) => [m.number, m]));
  const ordered = orderTheyAskQuestions(theyAsk.questions, revelationOrder);

  const questions: TheyAskCardData[] = ordered.map((q) => {
    const verseItems: TheyAskVerseItem[] = q.verses.map((key) => {
      const parsed = parseVerseKey(key);
      if (!parsed) throw new Error(`Invalid verse key "${key}" in they-ask "${q.id}"`);
      const chapter = chapters.get(parsed.surah);
      const meta = metaBySurah.get(parsed.surah);
      const surahName = chapter?.nameSimple ?? String(parsed.surah);
      const place = meta?.revelationPlace ?? 'makkah';
      const loaded = ayahs.get(key);
      const ayah: StoryAyah | null =
        loaded && loaded.length > 0
          ? {
              key,
              ref: `${surahName} ${key}`,
              verses: [...loaded],
              translation: loaded.map((v) => v.translation).join(' '),
              clause: null,
            }
          : null;
      return {
        key,
        surah: parsed.surah,
        ayahNumber: parsed.from,
        surahName,
        place,
        ayah,
      };
    });

    const primary = verseItems[0];
    if (!primary) throw new Error(`Question "${q.id}" has no verses`);

    return {
      id: q.id,
      topic: q.topic,
      question: q.question,
      asker: q.asker,
      context: q.context,
      source: q.source,
      note: q.note,
      surah: primary.surah,
      surahName: primary.surahName,
      firstAyah: primary.ayahNumber,
      place: primary.place,
      verses: verseItems,
    };
  });

  return { questions };
}
