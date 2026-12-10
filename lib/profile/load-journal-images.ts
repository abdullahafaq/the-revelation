import { getImage } from '../content/images.ts';
import { getSurahStories } from '../content/surahs.ts';

/** A surah's picture for the journal's thumbnails: the scene, and its 9:16 version for phones. */
export interface JournalImage {
  src: string;
  portrait?: string;
}

/** Surah number to its picture; a surah whose story isn't written yet has none. */
export async function loadJournalImages(): Promise<Record<number, JournalImage>> {
  const stories = await getSurahStories();
  return Object.fromEntries(
    stories.map((story) => {
      const { src, portrait } = getImage(story.image);
      return [story.number, portrait ? { src, portrait } : { src }];
    }),
  );
}
