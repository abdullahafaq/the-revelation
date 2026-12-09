import type { StoryAyah } from '../story/types.ts';

/** One ayah (or the dua) in a feeling, with the occasion it came down for. */
export interface FeelingCard {
  ayah: StoryAyah;
  surah: number;
  surahName: string;
  /** The verse key as written in the content, e.g. "9:40". */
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
export interface FeelingTile {
  slug: string;
  label: string;
  arabic: string;
  line: string;
}
