import type en from '../../content/copy/en.json';
import type { StageEntry } from '../content/schemas.ts';
import type { Verse } from '../qf/types.ts';

/** One passage of the Quran in a story, word by word, from QF by its verse key. */
export interface StoryAyah {
  key: string;
  /** "Al-Alaq 96:1–5", from QF's surah name. */
  ref: string;
  verses: Verse[];
  /** The ayahs' translations joined with a space. */
  translation: string;
  /**
   * The clause of a single verse the passage is about, by QF word position. `cut` is true when the
   * verses and translation above are only that clause, false when they are the whole verse and the
   * clause is only to be picked out (and played).
   */
  clause: { fromWord: number; toWord: number; cut: boolean } | null;
}

export interface StoryChip {
  number: number;
  name: string;
}

export type StoryScreen =
  | { kind: 'open' }
  | { kind: 'step'; heading: string; text: string; source: string; ayah: StoryAyah | null }
  | { kind: 'ayah'; ayah: StoryAyah; context: string | null; source: string | null }
  | { kind: 'map'; stop: number; heading: string; text: string; source: string; ayah: StoryAyah | null }
  | { kind: 'end'; chips: StoryChip[]; more: number; next: { part: number; title: string } }
  | { kind: 'final'; ayah: StoryAyah; context: string | null; source: string | null };

export interface StoryPartView {
  part: number;
  draft: boolean;
  title: string;
  years: string;
  place: string;
  stop: string;
  intro: string;
  /** A primary source to read further, opened by "Sources". */
  link: string | null;
  calligraphy: { src: string; alt: string; width: number; height: number };
  scene: { src: string; portrait: string | null; base: string | null; alt: string };
  stage: StageEntry;
  screens: StoryScreen[];
}

/** Everything the cached /story page sends the browser: nothing per user or per day. */
export interface StoryData {
  parts: StoryPartView[];
  /** The first surah revealed, for "Start reading Al-Alaq, the first revelation". */
  firstSurah: StoryChip;
  reciters: { defaultId: number; shownIds: number[] };
}

type Copy = typeof en;

/** The page's copy, sent to the client island once as templates. */
export interface StoryCopy {
  story: Copy['story'];
  common: Copy['common'];
  /** The reader's line for a recitation that wouldn't load, shared rather than copied. */
  surah: Pick<Copy['surah'], 'playerError'>;
}

/** The recitation as the screens see it: which passage is on, and the play/pause toggle. */
export interface StoryClipControls {
  playing: string | null;
  loading: boolean;
  toggle(ayah: StoryAyah): void;
}

/** What every story screen takes; `K` narrows the screen to the kind it draws. */
export interface StoryScreenProps<K extends StoryScreen['kind']> {
  part: StoryPartView;
  screen: Extract<StoryScreen, { kind: K }>;
  /** How many parts the story has, for "Part n of 6". */
  total: number;
  t: StoryCopy;
  /** Below 744 px; false until hydrated, so the first render matches the server's. */
  narrow: boolean;
}
