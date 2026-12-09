import { pathData } from '../ui/road.ts';
import type { EndSignInput, GroupInput, JourneyMode, LayoutStop, Pool, Sign } from './layout-types.ts';
import type { RoadShape } from './road-shape.ts';

export const stopSize = (id: number, current: number | null, desk: boolean): number =>
  id === current ? (desk ? 44 : 40) : desk ? 30 : 28;

/** A chapter's signpost at (x, y); its width is measured when the caller can, else the board's estimate. */
export function groupSign(
  g: GroupInput,
  x: number,
  y: number,
  center: boolean,
  signWidth?: (name: string) => number,
): Sign {
  const width = signWidth?.(g.signName) ?? Math.max(52, g.signName.length * 7.2 + 20);
  return { x, y, center, name: g.signName, year: g.signYear, width, arabic: false };
}

export function endSignAt(
  end: EndSignInput,
  mode: JourneyMode,
  x: number,
  y: number,
  center: boolean,
  signWidth?: (name: string) => number,
): Sign {
  const width = signWidth?.(end.name) ?? (mode === 'rev' ? 78 : 70);
  return { x, y, center, name: end.name, year: end.year, width, arabic: end.arabic };
}

/** The lit part of the road, from its start to the current stop (or all of it), and the pools behind the lantern. */
export function litRoad(road: RoadShape, stops: readonly LayoutStop[], current: number | null) {
  const points = road.points;
  const currentIndex = stops.findIndex((s) => s.id === current);
  const cur = stops[currentIndex];
  let litIndex = points.length - 1;
  if (cur) {
    let best = Number.POSITIVE_INFINITY;
    points.forEach(([x, y], i) => {
      const d = Math.abs(x - cur.x) + Math.abs(y - cur.y);
      if (d < best) {
        best = d;
        litIndex = i;
      }
    });
  }
  const cum = road.cum;
  const litTo = cum[litIndex] ?? 0;
  const pools: Pool[] = [];
  if (cur) {
    for (let k = 1; k <= 6; k++) {
      const back = litTo - k * 230;
      if (back < 0) break;
      let q = litIndex;
      while (q > 0 && (cum[q] ?? 0) > back) q--;
      const [x, y] = points[q] ?? [0, 0];
      pools.push({ x, y, radius: 150, opacity: Math.max(0.12, 0.7 - k * 0.1) });
    }
  }
  return {
    currentIndex,
    litIndex,
    litD: pathData(points.slice(0, Math.max(2, litIndex + 1))),
    litLength: litTo || 1,
    pools,
  };
}
