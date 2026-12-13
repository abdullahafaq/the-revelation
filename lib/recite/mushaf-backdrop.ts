/** The reader's choice of what sits behind the Recite mushaf, kept on this device only. */
export const MUSHAF_BACKDROP_KEY = 'rv:v1:mushaf-backdrop';

/** `plain` is the calm solid background; any other id names one of `site.quran.mushafBackdrops`. */
export const PLAIN_BACKDROP = 'plain';

/** The saved choice if it is still offered, else null (the default painting). */
export function readMushafBackdrop(offered: readonly string[]): string | null {
  try {
    const saved = window.localStorage.getItem(MUSHAF_BACKDROP_KEY);
    return saved && (saved === PLAIN_BACKDROP || offered.includes(saved)) ? saved : null;
  } catch {
    return null;
  }
}

export function saveMushafBackdrop(id: string): void {
  try {
    window.localStorage.setItem(MUSHAF_BACKDROP_KEY, id);
  } catch {
    // Private mode or full storage: the choice holds for this visit only.
  }
}
