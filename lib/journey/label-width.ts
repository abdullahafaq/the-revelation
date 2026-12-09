import type { JourneyMode } from './layout-types.ts';

// The board's extras around a stop label's measured text: padding and gaps, the book icon, the tag,
// and the padding around a juz's range line (board lines 1599, 1658).
const PADDING = 30;
const BOOK = 18;
const TAG = 64;
const SUB_PADDING = 20;

interface LabelWidths {
  text: number;
  book: boolean;
  current: boolean;
  /** A juz's range line, measured. */
  sub?: number;
}

/** A stop label's full width, which the road layout places as it is (Task 2). */
export function stopLabelWidth({ text, book, current, sub = 0 }: LabelWidths) {
  return Math.max(text + PADDING + (book ? BOOK : 0) + (current ? TAG : 0), sub + SUB_PADDING);
}

// On mobile the Arabic name is a second line under the name, the padding is the board's 22 and a
// label is at least 60 wide (board line 1658).
const MOBILE_PADDING = 22;
const MOBILE_MIN = 60;

/** A mobile stop label's full width: the wider of its name line and its Arabic line. */
export function mobileStopLabelWidth({
  text,
  arabic,
  book,
  current,
  sub = 0,
}: LabelWidths & { arabic: number }) {
  const nameLine = text + (book ? BOOK : 0) + (current ? TAG : 0);
  return Math.max(MOBILE_MIN, Math.max(nameLine, arabic) + MOBILE_PADDING, sub + SUB_PADDING);
}

const SIGN_PADDING = 20;
const SIGN_MIN = 52;

/** A signpost board's width from its measured name. */
export function signWidth(text: number): number {
  return Math.max(SIGN_MIN, text + SIGN_PADDING);
}

const END_SIGN_MIN: Record<JourneyMode, number> = { rev: 78, juz: 70 };

/** The last signpost (أكملت, or Juz 30) keeps the board's width, which its short name alone wouldn't fill. */
export function endSignWidth(text: number, mode: JourneyMode = 'rev'): number {
  return Math.max(END_SIGN_MIN[mode], text + SIGN_PADDING);
}

/** Text widths in the fonts the road's labels and signposts render in (MeasureProbes). */
export interface LabelMeasure {
  name: (text: string) => number;
  arabic: (text: string) => number;
  /** The Arabic name on its own line, as the road down the page shows it. */
  arabicLine: (text: string) => number;
  /** A juz's name (QF's words in QF's font), inline and on its own line. */
  quran: (text: string) => number;
  quranLine: (text: string) => number;
  /** A juz's verse range under its name. */
  sub: (text: string) => number;
  sign: (text: string) => number;
  signArabic: (text: string) => number;
}

/** What a stop's label measures: its name, its Arabic name (a surah's, or a juz's in QF's font) and range. */
interface LabelText {
  name: string;
  arabic: string;
  quran: boolean;
  sub: string | null;
  book: boolean;
}

/** A stop label's full width as the road shows it: inline Arabic on desktop, a line of its own on mobile. */
export function measuredLabelWidth(s: LabelText, m: LabelMeasure, desk: boolean, current: boolean): number {
  const sub = s.sub ? m.sub(s.sub) : 0;
  const name = m.name(s.name);
  if (desk) {
    const arabic = s.arabic ? (s.quran ? m.quran(s.arabic) : m.arabic(s.arabic)) : 0;
    return stopLabelWidth({ text: name + arabic, book: s.book, current, sub });
  }
  const arabic = s.arabic ? (s.quran ? m.quranLine(s.arabic) : m.arabicLine(s.arabic)) : 0;
  return mobileStopLabelWidth({ text: name, arabic, book: s.book, current, sub });
}

/** A signpost's width from its measured name; the road's last one keeps its board width. */
export function measuredSignWidth(
  name: string,
  end: { name: string; arabic: boolean },
  mode: JourneyMode,
  m: LabelMeasure,
): number {
  if (name !== end.name) return signWidth(m.sign(name));
  return endSignWidth(end.arabic ? m.signArabic(name) : m.sign(name), mode);
}
