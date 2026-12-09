import type { RoadLayout } from './layout-types.ts';
import { edgeFade, signReach } from './road-view.ts';

interface Faded {
  el: HTMLElement;
  left: number;
  right: number;
  /** The fade last written, so a frame only touches what changed. */
  last: number;
}

/** The stops and signposts of one layout, with their reach along the road. */
export interface EdgeFades {
  layout: RoadLayout;
  items: Faded[];
}

function collect(track: HTMLElement, layout: RoadLayout): EdgeFades {
  const items: Faded[] = [];
  for (const el of track.querySelectorAll<HTMLElement>('[data-stop]')) {
    const reach = layout.extents?.[Number(el.dataset.stop)];
    if (reach) items.push({ el, left: reach[0], right: reach[1], last: -1 });
  }
  for (const el of track.querySelectorAll<HTMLElement>('[data-sign]')) {
    const sign = layout.signs[Number(el.dataset.sign)];
    if (sign) {
      const [left, right] = signReach(sign);
      items.push({ el, left, right, last: -1 });
    }
  }
  return { layout, items };
}

/**
 * Fades the stops and signposts near the view's edges (the board's apply), through `--edge` on
 * each. A faded-out stop stops taking the pointer but stays focusable, so the roving tab stop
 * still works when it's off screen. Returns the cache for the next frame.
 */
export function applyEdgeFades(
  cache: EdgeFades | null,
  track: HTMLElement,
  layout: RoadLayout,
  x: number,
): EdgeFades {
  const fresh = cache && cache.layout === layout && cache.items[0]?.el.isConnected;
  const fades = fresh ? cache : collect(track, layout);
  for (const item of fades.items) {
    const f = Math.round(edgeFade(item.left - x, item.right - x, layout.viewW) * 1000) / 1000;
    if (f === item.last) continue;
    item.last = f;
    item.el.style.setProperty('--edge', String(f));
    item.el.style.pointerEvents = f > 0 ? '' : 'none';
  }
  return fades;
}
