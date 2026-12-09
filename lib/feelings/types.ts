import type en from '../../content/copy/en.json';
import type { StoryAyah } from '../story/types.ts';

type Copy = typeof en;

/** One ayah (or the dua) in a feeling, with the occasion it came down for. */
export interface FeelingCard {
  ayah: StoryAyah;
  surah: number;
  surahName: string;
  /** The verse key as shown, with an en dash in a range: "9:40", "20:46–47". */
  key: string;
  /** The ayah the note box opens on: the first of the range. */
  firstAyah: number;
  /** `source` is null for the dua, whose story is the surah itself. */
  occasion: { kind: 'story' | 'about' | 'dua'; text: string; source: string | null };
  /** Who said it, on the dua only. */
  who: string | null;
}

/** Everything the cached /feelings/<slug> page sends the browser: nothing per user. */
export interface FeelingView {
  slug: string;
  draft: boolean;
  label: string;
  arabic: string;
  line: string;
  steps: FeelingCard[];
  dua: FeelingCard;
  /** The same dua's id in duas.json, when it has one. */
  duaLink: string | null;
}

/** One card of the /feelings grid. */
export interface FeelingSummary {
  slug: string;
  label: string;
  arabic: string;
  line: string;
}

/** The feelings pages' copy, sent to the client once as templates. */
export interface FeelingsCopy {
  feelings: Copy['feelings'];
  /** The reader's line for a recitation that wouldn't load, shared rather than copied. */
  surah: Pick<Copy['surah'], 'playerError'>;
  /** The play button's name, shared with the story. */
  story: Pick<Copy['story'], 'playAria'>;
}
