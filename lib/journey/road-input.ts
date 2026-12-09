import type { RoadLayout } from './layout-types.ts';
import { rubberBand } from './physics.ts';
import { clampScroll } from './scroll.ts';

// Page keys move most of a view (board onKey).
const PAGE_SHARE = 0.8;
// A focused stop this close to the view's edges is brought in (board focusin).
const FOCUS_LEFT = 80;
const FOCUS_RIGHT = 120;

/**
 * Where a wheel event sends the road, or null to let it through to the page: a vertical wheel
 * at either end of the road scrolls the page (to the footer and back), and so does any upward
 * wheel while the page is scrolled past the road. A sideways swipe is always kept, so a trackpad
 * at the road's end doesn't turn into the browser's back gesture.
 */
export function wheelTarget({
  aim,
  delta,
  horizontal,
  maxX,
  pageScrolled,
}: {
  aim: number;
  delta: number;
  horizontal: boolean;
  maxX: number;
  pageScrolled: boolean;
}): number | null {
  if (!horizontal && delta < 0 && (aim <= 0 || pageScrolled)) return null;
  if (!horizontal && delta > 0 && aim >= maxX) return null;
  return Math.max(0, Math.min(maxX, aim + delta));
}

/**
 * Whether a scrolling list under the pointer can still scroll the way the wheel goes; only then
 * does it keep the wheel. Anything else on the stage (the stop card included) leaves it to the road.
 */
export function canScroll(
  el: { scrollTop: number; scrollHeight: number; clientHeight: number },
  delta: number,
): boolean {
  if (delta < 0) return el.scrollTop > 0;
  return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
}

/** The road under a drag that started at `start` and has moved the pointer by `dx`; it resists past the ends. */
export function dragX(start: number, dx: number, maxX: number, viewW: number): number {
  const raw = start - dx;
  if (raw < 0) return rubberBand(raw, viewW);
  if (raw > maxX) return maxX + rubberBand(raw - maxX, viewW);
  return raw;
}

/**
 * The stop a key moves focus to (←/→ one stop, Home/End the ends), or null for other keys. On the
 * road down the page (`vertical`), ↓/↑ move along it too.
 */
export function stopKey(key: string, index: number, count: number, vertical = false): number | null {
  const last = count - 1;
  if (key === 'ArrowRight' || (vertical && key === 'ArrowDown')) return Math.min(last, index + 1);
  if (key === 'ArrowLeft' || (vertical && key === 'ArrowUp')) return Math.max(0, index - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return null;
}

export type RoadKey = { kind: 'nudge'; by: number } | { kind: 'glide'; to: number };

/** What a key does to the road itself: ←/→ a stop, Page keys most of a view, Home/End the ends. */
export function roadKey(key: string, layout: RoadLayout): RoadKey | null {
  if (key === 'ArrowRight') return { kind: 'nudge', by: layout.stopStep };
  if (key === 'ArrowLeft') return { kind: 'nudge', by: -layout.stopStep };
  if (key === 'PageDown') return { kind: 'nudge', by: layout.viewW * PAGE_SHARE };
  if (key === 'PageUp') return { kind: 'nudge', by: -layout.viewW * PAGE_SHARE };
  if (key === 'Home') return { kind: 'glide', to: 0 };
  if (key === 'End') return { kind: 'glide', to: layout.maxX };
  return null;
}

/** Where to glide when a stop takes focus near the view's edge, or null when it's well in view. */
export function focusGlideX(layout: RoadLayout, index: number, x: number): number | null {
  const s = layout.stops[index];
  if (!s) return null;
  const vx = s.x - x;
  if (vx >= FOCUS_LEFT && vx <= layout.viewW - FOCUS_RIGHT) return null;
  return clampScroll(s.x - layout.focusX, layout);
}

/** The road position that centres the view on a point of the overview strip (0–1). */
export function stripSeekX(layout: RoadLayout, f: number): number | null {
  if (!layout.fromStrip) return null;
  return clampScroll(layout.fromStrip(Math.max(0, Math.min(1, f))) - layout.viewW / 2, layout);
}
