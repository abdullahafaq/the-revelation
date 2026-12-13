import type { JourneyMode } from '../journey/layout-types.ts';
import type { AmbientRest } from '../reader/ambient.ts';

export type ReaderTheme = 'ivory' | 'night';
type AmbientBackground = 'painting' | 'plain';
/** How the painting sits behind ambient's words: a soft blurred veil, blurred all over, or untouched. */
export type AmbientBackdrop = 'veil' | 'blur' | 'clear';

export interface ReaderPrefs {
  theme: ReaderTheme;
  arabicSize: number;
  translationSize: number;
  /** null means the site default reciter. */
  reciterId: number | null;
  /** null means the site default translation; an id the site no longer offers reads as null too. */
  translationId: number | null;
  wordByWord: boolean;
  mode: 'verse' | 'reading';
  readingTab: 'arabic' | 'translation';
  /** Which order Profile's "Your road" card shows. */
  roadOrder: JourneyMode;
  /** Whether the desktop study panel follows the playing or scrolled-to ayah. */
  followAlong: boolean;
  /** Ambient mode backdrop: the surah's painting or a calm dark plain surface. */
  ambientBackground: AmbientBackground;
  ambientBackdrop: AmbientBackdrop;
  /** Which painting ambient shows: 'surah' for the surah's own, 'auto' for the time of day, else a mushaf backdrop id (D-153, D-167). */
  ambientScene: string;
  /** Whether ambient shows the translation under the Arabic. */
  ambientTranslation: boolean;
  /** Whether ambient shows the time in a corner. */
  ambientClock: boolean;
  /** Whether ambient shows the ayahs before and after, when they fit whole. */
  ambientAround: boolean;
  /** Ambient's brightness in percent; 100 leaves the painting as it is. */
  ambientBrightness: number;
  /** Ambient's own text size in percent, apart from the reader's sizes. */
  ambientZoom: number;
  /** Seconds of silence ambient leaves after each ayah; 0 is off. */
  ambientRest: AmbientRest;
}

export interface ReadingSession {
  surah: number;
  ayah: number;
  at: string;
}

export interface Note {
  key: string;
  text: string;
  updatedAt: string;
}

export type Goal = (
  | { kind: 'surah' }
  | { kind: 'juz' }
  | { kind: 'months'; months: number }
  | { kind: 'own' }
) & {
  createdAt: string;
};

/**
 * Every method is async so the Quran ID store (network) can implement the same interface as the
 * localStorage one.
 */
export interface ProgressStore {
  getBookmarks(): Promise<string[]>;
  /** Bookmarks the verse or not, as the reader asked; resolves to whether it is bookmarked now. */
  setBookmark(key: string, bookmarked: boolean): Promise<boolean>;
  getLastSession(): Promise<ReadingSession | null>;
  saveSession(session: ReadingSession): Promise<void>;
  getNote(key: string): Promise<Note | null>;
  /** The most recently updated note (Today's journal card); ties go to the later verse. */
  getLatestNote(): Promise<Note | null>;
  /** Every note, for the sync check. */
  getAllNotes(): Promise<Note[]>;
  saveNote(key: string, text: string): Promise<Note>;
  deleteNote(key: string): Promise<void>;
  /** Surah number to the ISO time it was marked read. */
  getReadSurahs(): Promise<Record<number, string>>;
  markSurahRead(surah: number): Promise<void>;
  unmarkSurahRead(surah: number): Promise<void>;
  getGoal(): Promise<Goal | null>;
  /** On this device only; null clears it. */
  setGoal(goal: Goal | null): Promise<void>;
  /** Juz number (1 to 30) to the ISO time it was marked read, apart from read surahs. */
  getReadJuz(): Promise<Record<number, string>>;
  markJuzRead(juz: number): Promise<void>;
  unmarkJuzRead(juz: number): Promise<void>;
  getPrefs(): Promise<ReaderPrefs>;
  setPrefs(patch: Partial<ReaderPrefs>): Promise<ReaderPrefs>;
  getSeenMoments(): Promise<number[]>;
  markMomentSeen(surah: number): Promise<void>;
  /** Last ayah reached per surah on this device (surah number → ayah number, D-134). */
  getSurahPositions(): Promise<Record<number, number>>;
  saveSurahPosition(surah: number, ayah: number): Promise<void>;
}
