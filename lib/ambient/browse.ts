import { matchesQuery } from '../quran/index-view.ts';
import type { AmbientSurah } from './types.ts';
import type { PlayOrder } from './up-next.ts';

/** "Under 10 min", in seconds. */
const BRIEF_SECONDS = 600;

export const BROWSE_FILTERS = ['all', 'brief', 'makkah', 'madinah'] as const;
export type BrowseFilter = (typeof BROWSE_FILTERS)[number];

/** /ambient's list: the surahs that match the search and the filter, in the chosen order. */
export function browseSurahs(
  surahs: readonly AmbientSurah[],
  { query, filter, order }: { query: string; filter: BrowseFilter; order: PlayOrder },
): AmbientSurah[] {
  const shown = surahs.filter((surah) => {
    // One whose length isn't known can't be promised to be brief.
    if (filter === 'brief' && (surah.seconds === null || surah.seconds >= BRIEF_SECONDS)) return false;
    if ((filter === 'makkah' || filter === 'madinah') && surah.place !== filter) return false;
    return matchesQuery(surah, query);
  });
  return shown.sort((a, b) => (order === 'mushaf' ? a.number - b.number : a.revealed - b.revealed));
}

/** The surah a link asks for (`/ambient?surah=67`), or null when it names none. */
export function surahFromSearch(search: string): number | null {
  const raw = new URLSearchParams(search).get('surah') ?? '';
  const n = Number(raw);
  return /^\d{1,3}$/.test(raw) && n >= 1 && n <= 114 ? n : null;
}
