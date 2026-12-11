import { SURAH_COUNT } from '../quran/verse-key.ts';
import { type SurahStory, surahSchema } from './schemas.ts';

/** A surah's story from content/surahs/NNN.json, or null while that file is still unwritten. */
export async function getSurahStory(n: number): Promise<SurahStory | null> {
  if (!Number.isInteger(n) || n < 1 || n > SURAH_COUNT) throw new RangeError(`No surah ${n}`);
  try {
    const file = String(n).padStart(3, '0');
    return surahSchema.parse((await import(`@/content/surahs/${file}.json`)).default);
  } catch (cause) {
    if (cause instanceof Error && /Cannot find module/.test(cause.message)) return null;
    throw cause;
  }
}

export async function getSurahStories(): Promise<SurahStory[]> {
  const all = await Promise.all(Array.from({ length: SURAH_COUNT }, (_, i) => getSurahStory(i + 1)));
  return all.filter((story) => story !== null);
}

/**
 * Whether a surah shows a Story tag (the Quran index, the Journey book mark): only when the occasion of its revelation
 * is known. Every surah has background paragraphs since D-121, but most say no single occasion is
 * reported, and a tag on all 114 means nothing (D-122).
 */
export function hasKnownStory(story: Pick<SurahStory, 'moment'> | null | undefined): boolean {
  return story?.moment?.known === true;
}
