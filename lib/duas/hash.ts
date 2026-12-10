/** The dua a `#<id>` fragment opens, or null for no fragment or an id the page doesn't list. */
export function duaFromHash(hash: string, ids: ReadonlySet<string>): string | null {
  if (!hash.startsWith('#')) return null;
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
  return ids.has(id) ? id : null;
}
