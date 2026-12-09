import type { RoadLayout } from './layout-types.ts';

/** A desktop scroll position kept between the road's start and its end. */
export function clampScroll(x: number, layout: RoadLayout): number {
  return Math.max(0, Math.min(layout.maxX, x));
}

/**
 * The index of the stop nearest `at` along the road's axis: x on desktop, y on mobile.
 * Used to keep the same stop in place through a re-layout.
 */
export function nearestStopAt(at: number, layout: RoadLayout): number {
  const axis = (i: number) => {
    const s = layout.stops[i];
    return s ? (layout.desk ? s.x : s.y) : 0;
  };
  const n = layout.stops.length;
  if (!n) return -1;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (axis(mid) < at) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && at - axis(lo - 1) < axis(lo) - at ? lo - 1 : lo;
}

/** Where the road settles on arrival: the current stop on the focus line, or the last stop when all is read. */
export function arrivalX(layout: RoadLayout): number {
  const s = layout.stops[layout.currentIndex] ?? layout.stops.at(-1);
  return clampScroll((s?.x ?? 0) - layout.focusX, layout);
}

/** After a re-layout, the scroll that keeps the stop on the focus line at the same place on screen. */
export function anchoredX(previous: RoadLayout, x: number, next: RoadLayout): number {
  const i = nearestStopAt(x + previous.focusX, previous);
  const before = previous.stops[i];
  const after = next.stops[i];
  if (!before || !after) return clampScroll(x, next);
  return clampScroll(after.x - (before.x - x), next);
}

/** A chapter row's target: the group's first stop, a little in from the left (the board's goGroup). */
export function groupStartX(layout: RoadLayout, group: number): number {
  const s = layout.stops.find((st) => st.group === group);
  return clampScroll((s?.x ?? 0) - Math.min(layout.viewW * 0.3, 420), layout);
}
