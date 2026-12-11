/**
 * Picks an unopened surah for Today's "Somewhere new" button (D-147), favouring the current
 * Journey chapter (the first chapter that still has unopened surahs). Returns `null` if all
 * surahs have been opened.
 */
export function pickSomewhereNew(
  chapters: ReadonlyArray<{ surahs: readonly number[] }>,
  opened: ReadonlySet<number>,
  random: () => number = Math.random,
): number | null {
  for (const chapter of chapters) {
    const unopened = chapter.surahs.filter((n) => !opened.has(n));
    if (unopened.length > 0) {
      const idx = Math.min(unopened.length - 1, Math.floor(Math.max(0, random()) * unopened.length));
      return unopened[idx] ?? unopened[0] ?? null;
    }
  }
  return null;
}
