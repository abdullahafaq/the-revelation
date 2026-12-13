/** How long an ayah must stay in the reading area before it counts as read. */
export const DWELL_MS = 1500;
/** With no scroll, tap or key for this long, the reader is taken to have stopped. */
export const IDLE_MS = 60_000;
/** The longest gap between two looks that still counts, so a laptop's sleep never becomes reading. */
const MAX_STEP_MS = 5000;
/** How much of an ayah, or of the reading area for a long one, must be in view. */
const ENOUGH = 0.5;

/** Reading not yet handed over: whole active seconds, and the ayahs first read in them. */
export interface ReadingBatch {
  surah: number;
  seconds: number;
  ayahs: readonly number[];
}

/** Ayah numbers of one surah as verse keys, neighbours joined: 1, 2, 3, 7 is `18:1-3`, `18:7`. */
export function mergeAyahs(surah: number, ayahs: Iterable<number>): string[] {
  const spans: { from: number; to: number }[] = [];
  for (const ayah of [...new Set(ayahs)].sort((a, b) => a - b)) {
    const last = spans.at(-1);
    if (last && ayah === last.to + 1) last.to = ayah;
    else spans.push({ from: ayah, to: ayah });
  }
  return spans.map(({ from, to }) => (from === to ? `${surah}:${from}` : `${surah}:${from}-${to}`));
}

/** Half the ayah is in the reading area; or, for one too long to fit, it fills half the area. */
export function isInReadingArea(ratio: number, visibleHeight: number, areaHeight: number): boolean {
  return ratio >= ENOUGH || (areaHeight > 0 && visibleHeight >= areaHeight * ENOUGH);
}

/**
 * One visit to a surah: which ayahs were read, and for how long. Everything runs on one clock that
 * moves only while the page is open to the reader and they are active (or the recitation plays), so
 * a hidden tab or an idle page adds neither seconds nor ayahs. Times are `performance.now()` values.
 */
export function createReadingTracker(start: number) {
  let activeMs = 0;
  let handedOverMs = 0;
  let lastLook = start;
  // Opening the page is itself something the reader did: a short surah may need no scroll at all.
  let lastInput = start;
  let open = false;
  let playing = false;
  /** Ayahs in the reading area not yet counted, with the active clock when each came in. */
  const inView = new Map<number, number>();
  const counted = new Set<number>();
  let fresh: number[] = [];

  function advance(now: number): void {
    const from = lastLook;
    lastLook = now;
    if (!open) return;
    const end = playing ? now : Math.min(now, lastInput + IDLE_MS);
    activeMs += Math.min(Math.max(0, end - from), MAX_STEP_MS);
  }

  function countIfStayed(ayah: number, since: number): void {
    if (activeMs - since < DWELL_MS) return;
    inView.delete(ayah);
    counted.add(ayah);
    fresh.push(ayah);
  }

  return {
    enter(ayah: number, now: number): void {
      if (counted.has(ayah) || inView.has(ayah)) return;
      advance(now);
      inView.set(ayah, activeMs);
    },
    leave(ayah: number, now: number): void {
      const since = inView.get(ayah);
      if (since === undefined) return;
      advance(now);
      countIfStayed(ayah, since);
      inView.delete(ayah);
    },
    /** The reader scrolled, tapped or pressed a key. */
    input(now: number): void {
      advance(now);
      lastInput = now;
    },
    /** `open`: the tab is visible and nothing covers the page. Each state holds until the next look. */
    look(now: number, state: { open: boolean; playing: boolean }): void {
      advance(now);
      open = state.open;
      playing = state.playing;
      for (const [ayah, since] of inView) countIfStayed(ayah, since);
    },
    /** What is new since the last take, each ayah once a visit; null when there is nothing. */
    take(): Omit<ReadingBatch, 'surah'> | null {
      const seconds = Math.floor((activeMs - handedOverMs) / 1000);
      if (seconds < 1 && fresh.length === 0) return null;
      handedOverMs += seconds * 1000;
      const ayahs = fresh;
      fresh = [];
      return { seconds, ayahs };
    },
  };
}

export type ReadingTracker = ReturnType<typeof createReadingTracker>;
