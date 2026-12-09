/** One verse on or off; the same set back when it is already that way, so React skips the render. */
export function withBookmark(set: ReadonlySet<string>, key: string, on: boolean): ReadonlySet<string> {
  if (set.has(key) === on) return set;
  const next = new Set(set);
  if (on) next.add(key);
  else next.delete(key);
  return next;
}

/**
 * The list the store loaded, with every verse the reader toggled while it was loading kept as they
 * left it: a load that lands late must not undo a bookmark made meanwhile.
 */
export function mergeLoaded(
  loaded: readonly string[],
  touched: ReadonlyMap<string, boolean>,
): ReadonlySet<string> {
  let set: ReadonlySet<string> = new Set(loaded);
  for (const [key, on] of touched) set = withBookmark(set, key, on);
  return set;
}

/** Where the reader's store keeps bookmarks: this device, or the signed-in Quran ID account. */
export type BookmarkHome = 'device' | 'account';

/**
 * The taps to send again when the reader's store changes. Only a move from this device to the
 * account replays them, so a bookmark tapped while the account was still loading reaches it; a
 * sign-out never copies the account's taps onto this device.
 */
export function intentsToReplay(
  touched: ReadonlyMap<string, boolean>,
  from: BookmarkHome | null,
  to: BookmarkHome,
): ReadonlyMap<string, boolean> {
  return from === 'device' && to === 'account' ? new Map(touched) : new Map();
}
