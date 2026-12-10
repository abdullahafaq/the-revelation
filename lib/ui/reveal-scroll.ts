/**
 * Where a sideways-scrolling row should scroll to so one item in it is in full view, or null when
 * it already is. Positions are in the row's own scroll coordinates; an item wider than the row
 * shows its start.
 */
export function revealScroll(
  view: { scroll: number; width: number },
  item: { start: number; end: number },
): number | null {
  if (item.start < view.scroll) return item.start;
  if (item.end > view.scroll + view.width) return Math.min(item.start, item.end - view.width);
  return null;
}
