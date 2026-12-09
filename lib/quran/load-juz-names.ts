import 'server-only';
import { mapLimit } from '../async/map-limit.ts';
import { getJuzNames } from '../content/juz.ts';
import { getVerse } from '../qf/content.ts';
import { QfError } from '../qf/errors.ts';
import { juzNameFromWords } from './index-data.ts';

/** QF calls in flight at once. */
const VERSE_CONCURRENCY = 4;
/**
 * The names fail soft (D-036), so they get one attempt each and one budget for all 30: a slow QF
 * costs the cards their Arabic names, never a long first render. With the chapters call, a render
 * of /quran or /journey makes 32 subrequests (1 token + 1 chapters + 30 verses).
 */
const NAME_ATTEMPTS = 1;
const NAMES_BUDGET_MS = 8000;

/** The promise's value, or null if it hasn't settled by the deadline. */
async function beforeDeadline<T>(promise: Promise<T>, deadline: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), Math.max(0, deadline - Date.now()));
  });
  try {
    return await Promise.race([promise, late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Each juz's traditional name, read from QF's words (D-036), for /quran and the juz road. A juz
 * whose name couldn't be fetched in time is left out, and the page shows it without one.
 */
export async function loadJuzNames(): Promise<Map<number, string>> {
  const names = getJuzNames();
  const deadline = Date.now() + NAMES_BUDGET_MS;
  const resolved = await mapLimit(names, VERSE_CONCURRENCY, async (entry) => {
    if (Date.now() >= deadline) {
      console.warn(`juz ${entry.juz}: skipped, out of time`);
      return null;
    }
    try {
      const verse = await beforeDeadline(getVerse(entry.nameFrom, { attempts: NAME_ATTEMPTS }), deadline);
      if (verse === null) {
        console.warn(`juz ${entry.juz}: ${entry.nameFrom} took too long`);
        return null;
      }
      const name = juzNameFromWords(verse.words, entry);
      if (name === null) console.warn(`juz ${entry.juz}: word ${entry.word} missing in ${entry.nameFrom}`);
      return name;
    } catch (error) {
      const reason = error instanceof QfError ? error.kind : 'unexpected error';
      console.warn(`juz ${entry.juz}: could not fetch ${entry.nameFrom} (${reason})`);
      return null;
    }
  });
  return new Map(
    names.flatMap((entry, i) => {
      const name = resolved[i];
      return name ? [[entry.juz, name] as const] : [];
    }),
  );
}
