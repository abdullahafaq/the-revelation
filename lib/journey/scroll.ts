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

/** The scroll that brings a stop to the focus line: where the mobile road's reader lands on desktop. */
export function stopX(layout: RoadLayout, index: number): number {
  return clampScroll((layout.stops[index]?.x ?? 0) - layout.focusX, layout);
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

// Mobile: the page scrolls, so these are scroll positions down the road's track (y), never above it.

// The board's mobile arrival puts the reader's stop a little above the middle of the screen.
const ARRIVAL_SHARE = 0.46;
// The board's goGroup brings a chapter's header this far under the nav.
const CHAPTER_UNDER_NAV = 112;

/** The scroll that puts a stop `screenY` px down the screen. */
export function stopTop(layout: RoadLayout, index: number, screenY: number): number {
  return Math.max(0, (layout.stops[index]?.y ?? 0) - screenY);
}

/** Where the page settles on arrival: the current stop (or the last, when all is read) at 46 % of the screen. */
export function arrivalTop(layout: RoadLayout, viewH: number): number {
  const i = layout.currentIndex >= 0 ? layout.currentIndex : layout.stops.length - 1;
  return stopTop(layout, i, viewH * ARRIVAL_SHARE);
}

/** After a re-layout, the scroll that keeps the stop nearest the screen's middle at the same height. */
export function anchoredTop(previous: RoadLayout, top: number, viewH: number, next: RoadLayout): number {
  const i = nearestStopAt(top + viewH / 2, previous);
  const before = previous.stops[i];
  if (!before || !next.stops[i]) return Math.max(0, top);
  return stopTop(next, i, before.y - top);
}

/** A chapter row's target on mobile: the chapter's header just under the chip (the board's goGroup). */
export function chapterTop(layout: RoadLayout, group: number, navH: number): number {
  return Math.max(0, (layout.groups[group]?.headerTop ?? 0) - navH - CHAPTER_UNDER_NAV);
}
