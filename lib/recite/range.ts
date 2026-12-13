import { SURAH_COUNT } from '../quran/verse-key.ts';
import { type AyahKey, type Passage, parseAyahKey } from './passage.ts';
import type { PracticePassage } from './types.ts';

type Params = Record<string, string | string[] | undefined>;

const first = (raw: string | string[] | undefined) => (Array.isArray(raw) ? raw[0] : raw);

function positiveInt(raw: string | string[] | undefined): number | null {
  const value = first(raw)?.trim();
  if (!value || !/^\d{1,4}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 ? n : null;
}

/**
 * The passage in a link: `/recite/practise?surah=N&from=V&to=V`. The ayahs are clamped to the surah; without
 * `to` it runs to the surah's end. Null when there is no such surah.
 */
export function parsePractiseParams(
  params: Params,
  versesCountFor: (surah: number) => number | undefined,
): Passage | null {
  const surah = positiveInt(params.surah);
  if (surah === null || surah > SURAH_COUNT) return null;
  const last = versesCountFor(surah);
  if (!last) return null;
  const fromAyah = Math.min(last, positiveInt(params.from) ?? 1);
  const toAyah = Math.min(last, Math.max(fromAyah, positiveInt(params.to) ?? last));
  return [{ surah, fromAyah, toAyah }];
}

/** A mushaf page in a link (`?page=N`), 1 to `pages`. */
export function parsePageParam(params: Params, pages: number): number | null {
  const page = positiveInt(params.page);
  return page !== null && page <= pages ? page : null;
}

export const PRACTISE_TABS = ['home', 'learn', 'recite', 'test', 'progress'] as const;
export type PractiseTab = (typeof PRACTISE_TABS)[number];

/** The tab in a link. A link with a passage and no tab is an older one, and opens Recite. */
export function practiseTab(params: Params): PractiseTab {
  const asked = first(params.tab);
  return (
    PRACTISE_TABS.find((tab) => tab === asked) ??
    (first(params.surah) || first(params.page) ? 'recite' : 'home')
  );
}

export const practiseTabHref = (tab: PractiseTab): string =>
  tab === 'home' ? '/recite/practise' : `/recite/practise?tab=${tab}`;

/** The Practise page for an old `/recite?mode=practise&…` link, keeping only the passage. */
export function practiseHref(params: Params): string {
  if (positiveInt(params.surah) === null) return '/recite/practise';
  const query = new URLSearchParams();
  for (const name of ['surah', 'from', 'to']) {
    const value = positiveInt(params[name]);
    if (value !== null) query.set(name, String(value));
  }
  return `/recite/practise?${query}`;
}

/** Where a reopened session starts: the furthest ayah begun, since it may have been cut short. */
export function resumeAyah(passage: PracticePassage, recitedAyahs: ReadonlySet<AyahKey>): number {
  let furthest = passage.fromAyah;
  for (const key of recitedAyahs) {
    const at = parseAyahKey(key);
    if (at && at.surah === passage.surah && at.ayah > furthest && at.ayah <= passage.toAyah) {
      furthest = at.ayah;
    }
  }
  return furthest;
}
