export interface StoryPos {
  /** 1-based, as in the URL and the board. */
  part: number;
  /** 0-based screen within the part. */
  idx: number;
}

/** Screens in a part; 1 for a part that doesn't exist, so a position never points past the data. */
function screensIn(counts: number[], part: number): number {
  return counts[part - 1] ?? 1;
}

export function clampPos(pos: StoryPos, counts: number[]): StoryPos {
  const part = Math.min(Math.max(pos.part, 1), counts.length);
  const idx = Math.min(Math.max(pos.idx, 0), screensIn(counts, part) - 1);
  return { part, idx };
}

export function nextPos(pos: StoryPos, counts: number[]): StoryPos | null {
  if (pos.idx < screensIn(counts, pos.part) - 1) return { part: pos.part, idx: pos.idx + 1 };
  if (pos.part < counts.length) return { part: pos.part + 1, idx: 0 };
  return null;
}

export function prevPos(pos: StoryPos, counts: number[]): StoryPos | null {
  if (pos.idx > 0) return { part: pos.part, idx: pos.idx - 1 };
  if (pos.part > 1) return { part: pos.part - 1, idx: screensIn(counts, pos.part - 1) - 1 };
  return null;
}

const FIRST_YEAR = 610;
const YEAR_SPAN = 22;
const LAST_YEAR = 632;

/** Where a year sits on the 610-632 timeline, in percent. */
export function yearPct(year: number): number {
  return ((year - FIRST_YEAR) / YEAR_SPAN) * 100;
}

/** How far along the 610-632 timeline a screen sits: part marks are years, screens ease between them. */
export function timelinePct(pos: StoryPos, marks: number[], count: number, isFinal: boolean): number {
  if (isFinal) return 100;
  const from = marks[pos.part - 1] ?? FIRST_YEAR;
  const to = marks[pos.part] ?? LAST_YEAR;
  return yearPct(from + ((to - from) * pos.idx) / count);
}

/** The parts whose paintings may be downloaded now: the one on screen first, then the next (D-041). */
export function paintingParts(part: number, parts: number): number[] {
  return part < parts ? [part, part + 1] : [part];
}

const SWIPE_MIN = 60;
const SWIPE_RATIO = 1.5;

/** A drag that is long and mostly horizontal: left goes forward (1), right back (-1). */
export function swipeDir(dx: number, dy: number): 1 | -1 | 0 {
  if (Math.abs(dx) <= SWIPE_MIN || Math.abs(dx) <= Math.abs(dy) * SWIPE_RATIO) return 0;
  return dx < 0 ? 1 : -1;
}

const LONG_AYAH = 90;
const MEDIUM_AYAH = 40;

/** The key ayah's size by its length in characters, so long ayahs still fit the stage. */
export function ayahFontSize(chars: number, narrow: boolean): number {
  if (chars > LONG_AYAH) return narrow ? 28 : 46;
  if (chars > MEDIUM_AYAH) return narrow ? 32 : 54;
  return narrow ? 36 : 62;
}

interface CloseContext {
  referrer: string;
  origin: string;
  historyLength: number;
  /** The URL the document itself was loaded from (the navigation entry's name). */
  documentUrl: string;
  pathname: string;
}

function sameOrigin(url: string, origin: string): boolean {
  try {
    return new URL(url).origin === origin;
  } catch {
    return false;
  }
}

/**
 * Close steps back only when the reader came from a page of ours. A soft navigation leaves the
 * referrer and the document's own URL untouched, so a document loaded as another path means we
 * got here inside the app; after a full load the referrer says it.
 */
export function closeBy({
  referrer,
  origin,
  historyLength,
  documentUrl,
  pathname,
}: CloseContext): 'back' | 'link' {
  if (historyLength <= 1) return 'link';
  try {
    if (documentUrl !== '' && new URL(documentUrl).pathname !== pathname) return 'back';
  } catch {
    // An unreadable entry name says nothing; the referrer decides.
  }
  return referrer !== '' && sameOrigin(referrer, origin) ? 'back' : 'link';
}
