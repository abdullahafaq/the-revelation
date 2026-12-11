import 'server-only';
import { cache } from 'react';
import { copyGroup } from '../content/copy.ts';
import { getImage } from '../content/images.ts';
import { getSite } from '../content/site.ts';
import { getVerse } from '../qf/content.ts';
import { getChapterMeta } from '../quran/chapters.ts';
import type { ReaderCopy, ReaderImage } from '../reader/types.ts';
import { loadReciteData } from './load-recite-data.ts';
import type { RecitePageData } from './types.ts';

/** Standard 15-line Madani mushaf start page for each of the 30 juz. */
const JUZ_START_PAGES: readonly number[] = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442,
  462, 482, 502, 522, 542, 562, 582,
];

interface MushafBackdrop {
  id: string;
  label: string;
  image: ReaderImage;
}

export interface MushafShellData extends RecitePageData {
  /** The paintings a reader can choose behind the book; the first is the default. Plain is extra. */
  backdrops: MushafBackdrop[];
  /** The reader's surah copy, for the story presentation (the Moment) played over the book. */
  storyCopy: ReaderCopy['surah'];
  /** Starting page (1..604) for each surah, indexed by surah number. */
  surahStartPages: Record<number, number>;
  /** QF's verbatim 1:1 text for Bismillah lines (CLAUDE.md rule 2). */
  bismillahText: string;
  juzStartPages: readonly number[];
}

export const loadMushafData = cache(async (): Promise<MushafShellData> => {
  const [base, bismillah] = await Promise.all([loadReciteData(), getVerse('1:1')]);
  const surahStartPages: Record<number, number> = {};
  for (const ch of getChapterMeta()) {
    surahStartPages[ch.number] = ch.pages[0];
  }
  const copy: Record<string, string | undefined> = copyGroup('recite');
  const backdrops = getSite().quran.mushafBackdrops.map(({ id, image }) => {
    const img = getImage(image);
    return {
      id,
      label: copy[`backdrop${id[0]?.toUpperCase() ?? ''}${id.slice(1)}`] ?? id,
      image: {
        src: img.src,
        portrait: img.portrait ?? null,
        width: img.width,
        height: img.height,
        alt: img.alt,
        focal: img.focal ?? null,
        base: img.base ?? null,
      },
    };
  });
  const [first] = backdrops;
  if (!first) throw new Error('site.quran.mushafBackdrops is empty');
  return {
    ...base,
    mushafScene: first.image,
    backdrops,
    storyCopy: copyGroup('surah'),
    surahStartPages,
    bismillahText: bismillah.text,
    juzStartPages: JUZ_START_PAGES,
  };
});
