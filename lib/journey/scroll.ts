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
