import 'server-only';
import { isTranslationOffered } from '../content/site.ts';
import type { PreferencesView } from '../qf/user.ts';

/** The reader's quran.com choices, kept to the ones this site offers. Null: nothing we can use. */
export interface AccountPrefs {
  reciterId: number | null;
  translationId: number | null;
}

/** The first of the reader's quran.com translations we offer stands in for their list. */
export function pickAccountPrefs(view: PreferencesView, shownReciterIds: readonly number[]): AccountPrefs {
  const reciterId =
    view.reciterId !== undefined && shownReciterIds.includes(view.reciterId) ? view.reciterId : null;
  const translationId = view.translationIds?.find((id) => isTranslationOffered(id)) ?? null;
  return { reciterId, translationId };
}
