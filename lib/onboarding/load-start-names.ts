import 'server-only';
import { getChapter } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';

/**
 * The QF names of the surahs /welcome's starts open (never stored, D-023). A failure leaves a name
 * out, and the card says "Surah 96" instead until the next hourly render (D-104).
 */
export async function loadStartNames(surahs: readonly number[]): Promise<Map<number, string>> {
  const names = new Map<number, string>();
  await Promise.all(
    surahs.map((n) =>
      getChapter(n).then(
        (chapter) => {
          names.set(n, chapter.nameSimple);
        },
        (error: unknown) => {
          console.warn(
            `Welcome: QF unavailable for surah ${n} (${error instanceof QfError ? error.kind : 'error'}); the card shows its number.`,
          );
        },
      ),
    ),
  );
  return names;
}
