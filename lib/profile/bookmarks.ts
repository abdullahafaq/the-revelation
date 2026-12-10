import { parseVerseKey } from '../quran/verse-key.ts';
import { snippetUrl } from '../today/snippet.ts';

export interface BookmarkGroup {
  surah: number;
  keys: string[];
}

/**
 * Both stores list bookmarks oldest first: this device's appends each new one, and QF's `/bookmarks`
 * pages come in the order they were made. The tab shows the newest first, as the board does.
 */
export function newestFirst(keys: readonly string[]): string[] {
  return [...keys].reverse();
}

/** Bookmarks by surah: groups in the order their first bookmark comes, keys in the order given. A key that isn't a verse is left out. */
export function bookmarkGroups(keys: readonly string[]): BookmarkGroup[] {
  const groups = new Map<number, string[]>();
  for (const key of keys) {
    const range = parseVerseKey(key);
    if (!range) continue;
    const group = groups.get(range.surah);
    if (group) group.push(key);
    else groups.set(range.surah, [key]);
  }
  return [...groups].map(([surah, grouped]) => ({ surah, keys: grouped }));
}

/** The `/api/verses` page holding a key's text; a range shows its first ayah. */
export function versePagePath(key: string): string | null {
  const range = parseVerseKey(key);
  return range ? snippetUrl(range.surah, range.from) : null;
}

/** The verse pages the keys need, once each, in first-seen order, leaving out pages already asked for. */
export function pagesToFetch(visibleKeys: readonly string[], fetched: ReadonlySet<string>): string[] {
  const paths = new Set<string>();
  for (const key of visibleKeys) {
    const path = versePagePath(key);
    if (path && !fetched.has(path)) paths.add(path);
  }
  return [...paths];
}

/** Where focus goes after a bookmark is removed: the next one, else the one before, else nowhere (the list is empty). */
export function focusAfterRemove(order: readonly string[], key: string): string | null {
  const index = order.indexOf(key);
  if (index === -1) return null;
  return order[index + 1] ?? order[index - 1] ?? null;
}

/** Puts a key back at its old place (or the end, if the list has since got shorter), never twice. */
export function withKeyAt(keys: readonly string[], key: string, index: number): string[] {
  if (keys.includes(key)) return [...keys];
  const at = Math.min(Math.max(index, 0), keys.length);
  return [...keys.slice(0, at), key, ...keys.slice(at)];
}

// The board clamps a card's text only past these lengths, a little differently on a phone.
const ARABIC_LIMIT = { wide: 64, narrow: 60 };
const TRANSLATION_LIMIT = { wide: 96, narrow: 110 };

export interface VerseClamp {
  arabicWide: boolean;
  arabicNarrow: boolean;
  translationWide: boolean;
  translationNarrow: boolean;
}

/** Which of a card's two lines are long enough to clamp with the fade, at each width. */
export function verseClamp(arabic: string, translation: string): VerseClamp {
  return {
    arabicWide: arabic.length > ARABIC_LIMIT.wide,
    arabicNarrow: arabic.length > ARABIC_LIMIT.narrow,
    translationWide: translation.length > TRANSLATION_LIMIT.wide,
    translationNarrow: translation.length > TRANSLATION_LIMIT.narrow,
  };
}
