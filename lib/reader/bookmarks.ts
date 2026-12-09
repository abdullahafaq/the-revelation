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
