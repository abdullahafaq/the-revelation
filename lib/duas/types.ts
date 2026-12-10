import type en from '../../content/copy/en.json';
import type { StoryAyah } from '../story/types.ts';

type Copy = typeof en;

/** One dua: its words from QF by verse key, and our own note on when it was said. */
export interface DuaView {
  id: string;
  draft: boolean;
  title: string;
  /** Who said it, as the board's caps line. */
  who: string;
  when: string;
  note: string;
  ayah: StoryAyah;
  /** "Ta-Ha · 20:25–28", with an en dash in a range. */
  ref: string;
  surah: number;
  /** The ayah the dua opens at in the reader. */
  firstAyah: number;
  /** The verse key "Save" bookmarks: the first ayah of the range. */
  firstKey: string;
  /** The person's name in the hero, or the surah's own name for a dua nobody is listed for. */
  arabicName: string;
  salutation: boolean;
  /** The need cards' top line: the person's name, `who` for a needs-only dua, else the surah's name. */
  eyebrow: string;
}

export interface PersonView {
  id: string;
  name: string;
  arabic: string;
  line: string;
  salutation: boolean;
  /** The "Those who stood with them" heading goes before this person. */
  startsSupporters: boolean;
  duaIds: string[];
}

export interface NeedView {
  id: string;
  label: string;
  chip: string;
  line: string;
  duaIds: string[];
}

export type DuasViewName = 'prophets' | 'need';

/** Everything the cached /duas page sends the browser: nothing per user. */
export interface DuasData {
  people: PersonView[];
  needs: NeedView[];
  duas: Record<string, DuaView>;
  /** Each view's dua ids in the order "Next dua" follows. */
  orders: Record<DuasViewName, string[]>;
}

/** The page's copy, sent to the client once as templates. */
export interface DuasCopy {
  duas: Copy['duas'];
  /** The reader's line for a recitation that wouldn't load, shared rather than copied. */
  surah: Pick<Copy['surah'], 'playerError'>;
  /** The play button's name, shared with the story. */
  story: Pick<Copy['story'], 'playAria'>;
}
