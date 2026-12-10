import 'server-only';
import { getChapter } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';

export interface StartName {
  /** QF's transliterated name, e.g. "Al-'Alaq". */
  name: string;
  /** QF's Arabic name, set in Aref Ruqaa beside the start. */
  arabic: string;
}

/**
 * The QF names of the surahs /welcome's starts open (never stored, D-023). A failure leaves a name
 * out, and the start says "Surah 96" instead until the next hourly render (D-104).
 */
export async function loadStartNames(surahs: readonly number[]): Promise<Map<number, StartName>> {
  const names = new Map<number, StartName>();
  await Promise.all(
    surahs.map((n) =>
      getChapter(n).then(
        (chapter) => {
          names.set(n, { name: chapter.nameSimple, arabic: chapter.nameArabic });
        },
        (error: unknown) => {
          console.warn(
            `Welcome: QF unavailable for surah ${n} (${error instanceof QfError ? error.kind : 'error'}); the start shows its number.`,
          );
        },
      ),
    ),
  );
  return names;
}
