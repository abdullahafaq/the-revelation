// What the surah page hands the reader's client island: plain JSON, built on the server from
// lib/qf and lib/content, so the client never imports either (ARCHITECTURE.md, "Our content").
import type en from '@/content/copy/en.json';
import type { ShortcutsDialogData } from '../content/shortcuts.ts';
import type { ChapterInfo, Reciter, VersePage } from '../qf/types.ts';
import type { ReportTemplate } from '../report/report-href.ts';
import type { DayPart } from './ambient.ts';

type Copy = typeof en;

/** The copy groups the reader uses, as raw templates; the client fills `{placeholders}` itself. */
export interface ReaderCopy {
  surah: Copy['surah'];
  nav: Copy['nav'];
  toasts: Copy['toasts'];
  common: Copy['common'];
  translations: Copy['translations'];
  folders: Copy['folders'];
  /** The one-time tip after a /welcome start (D-101): only these few lines, not the whole welcome copy. */
  coachTip: { label: string; text: string; study: string; close: string };
  shortcuts: ShortcutsDialogData;
  ambientShortcuts: ShortcutsDialogData;
}

/** The part of it the ambient player uses, so a page without the reader can host it. */
export type AmbientCopy = Pick<ReaderCopy, 'surah' | 'common' | 'toasts' | 'ambientShortcuts'>;

export interface ReaderImage {
  src: string;
  portrait: string | null;
  width: number;
  height: number;
  alt: string;
  focal: string | null;
  base: string | null;
}

/** A neighbouring surah revealed around the same time, for SurahEnd's 4-card row (D-150). */
export interface AroundSurah {
  number: number;
  name: string;
  place: 'makkah' | 'madinah';
  line: string | null;
  imageSrc: string;
  imageFocal: string | null;
}

/** A neighbouring surah, for the end-of-surah cards and the road. */
export interface SurahLink {
  number: number;
  name: string;
  meaning: string;
  versesCount: number;
  /** 1-based place in the order of revelation. */
  revealed: number;
  /** Our one-line story, when the surah has one. */
  line: string | null;
}

interface StoryParagraph {
  text: string;
  source: string;
  /** Set when the paragraph is about some ayahs ("Its story"), not the whole surah. */
  verses: string | null;
}

interface Moment {
  place: string;
  year: string;
  stage: string;
  happening: string;
  known: boolean;
  highlight: string;
  listen: string[];
}

/** What the Moment (a surah's story presentation) needs: the reader passes its whole data, Recite's
 * mushaf just this, loaded on demand (D-124). */
export interface MomentData {
  surah: Pick<ReaderData['surah'], 'name' | 'meaning' | 'place' | 'versesCount' | 'revealed'>;
  story: Pick<ReaderData['story'], 'moment' | 'behind'>;
  image: ReaderImage;
}

/** A painting ambient mode offers instead of the surah's own (D-153). */
export interface AmbientScene {
  id: string;
  label: string;
  image: ReaderImage;
}

export interface ReaderData {
  surah: {
    number: number;
    name: string;
    nameArabic: string;
    meaning: string;
    versesCount: number;
    place: 'makkah' | 'madinah';
    revealed: number;
    bismillah: boolean;
    pages: [number, number];
  };
  firstPage: VersePage;
  reciters: Reciter[];
  defaultReciterId: number;
  /** Reciter ids marked "Calm" inside ambient mode only. */
  calmReciterIds: number[];
  /** Paintings ambient mode can use instead of the surah's own (the mushaf's set, D-153). */
  ambientScenes: AmbientScene[];
  /** Which of them the "Time of day" scene shows in each part of the day. */
  ambientDayScenes: Record<DayPart, string>;
  /** The default translation's name, shown while it is the one on the page. */
  translationName: string;
  /** The translations the reader offers (D-086), and the default among them. */
  translations: { id: number; name: string }[];
  defaultTranslationId: number;
  info: ChapterInfo | null;
  story: {
    draft: boolean;
    line: string | null;
    behind: StoryParagraph[];
    moment: Moment | null;
    prompt: string | null;
  };
  image: ReaderImage;
  bismillah: { src: string; width: number; height: number; alt: string; translation: string };
  neighbours: {
    nextRevealed: SurahLink | null;
    nextMushaf: SurahLink | null;
    previousRevealed: SurahLink | null;
  };
  aroundSameTime: AroundSurah[];
  /** The Journey chapter the surah belongs to: its surahs in revelation order, and the next one. */
  era: {
    id: number;
    title: string;
    years: string;
    surahs: number[];
    next: { title: string; year: string } | null;
  };
  /** All 114 surah numbers in order of revelation, for ambient's Up next. */
  revelationOrder: readonly number[];
  reportHref: string;
  siteUrl: string;
  reportTemplate: ReportTemplate;
  textIssueReportTemplate: ReportTemplate;
  /** The verse URL on quran.com, with `{surah}` and `{ayah}` to fill in. */
  quranComVerseUrl: string;
}
