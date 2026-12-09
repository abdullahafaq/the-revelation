import type { Point } from '../ui/road.ts';
import { seeded } from '../ui/stars.ts';
import { endSignAt, groupSign, litRoad, stopSize } from './layout-shared.ts';
import type {
  DeskLayoutInput,
  LayoutGroup,
  LayoutStop,
  Rect,
  RoadLayout,
  Sign,
  StopLabel,
} from './layout-types.ts';
import { roadShape } from './road-shape.ts';
import { stripRange } from './strip.ts';

const HALF_WIDTH = 16;
const STRIP_H = 64;
const SAMPLE = 8;

const overlaps = (a: Rect, b: Rect, pad: number) =>
  a.left < b.right + pad && b.left < a.right + pad && a.top < b.bottom + pad && b.top < a.bottom + pad;

/** A stone: centre x, y and radii rx, ry. */
type Stone = [number, number, number, number];

/** One stone as two SVG arcs. */
const stonePath = ([x, y, a, b]: Stone) =>
  `M${(x - a).toFixed(1)} ${y.toFixed(1)} a${a.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(2 * a).toFixed(1)} 0 a${a.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(-2 * a).toFixed(1)} 0`;

/** The sideways road (≥ 768 px): the board's `layout()` desktop branch, without year marks or lens sizes. */
export function deskLayout(input: DeskLayoutInput): RoadLayout {
  const { width: W, height: H, groups: inGroups, stopLabelWidth, mode, current, signWidth } = input;
  const rev = mode === 'rev';
  const hw = HALF_WIDTH;
  const panelW = W >= 1200 ? 248 : 48;
  const viewW = W - (20 + panelW + 16);
  const sp = rev ? 176 : 244;
  const gapX = rev ? 250 : 190;
  const mid = H - STRIP_H - (rev ? 158 : 176);
  const amp = Math.min(48, Math.max(26, (H - 640) * 0.2 + 30));
  const yOf = (x: number) =>
    mid + amp * Math.sin((x / 1180) * 2 * Math.PI + 0.7) + 12 * Math.sin((x / 2950) * 2 * Math.PI + 1.9);

  const stops: LayoutStop[] = [];
  const signXs: number[] = [];
  let x = 230;
  inGroups.forEach((g, gi) => {
    const prev = stops.at(-1);
    if (gi > 0 && prev) {
      x = prev.x + sp + gapX;
      signXs.push(prev.x + (sp + gapX) / 2);
    } else signXs.push(92);
    g.items.forEach((id, ii) => {
      if (ii > 0) x += sp;
      stops.push({ id, group: gi, index: stops.length, x, y: yOf(x), size: stopSize(id, current, true) });
    });
  });

  const lastX = stops.at(-1)?.x ?? x;
  const endSignX = lastX + 205;
  const endX = endSignX + 165;
  const trackW = Math.round(Math.max(endX + 120, lastX + viewW * 0.62));

  const roadPoints: Point[] = [];
  for (let px = -480; px < 0; px += SAMPLE) roadPoints.push([px, yOf(px)]);
  for (let px = 0; px <= endX; px += SAMPLE) roadPoints.push([px, yOf(px)]);
  const road = roadShape(roadPoints, hw, 130);
  const endSign: Point = [endSignX, yOf(endSignX) - hw - 3];
  const lastSample = Math.floor((endX + 40) / SAMPLE);

  /* labels alternate above and below; they clear the road's highest/lowest point under them */
  const labels = stops.map((s, i): StopLabel => {
    const above = i % 2 === 0;
    const w = stopLabelWidth(s.id);
    const lh = rev ? 24 : 40;
    const x0 = s.x - w / 2;
    const x1 = s.x + w / 2;
    let ext = above ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
    for (
      let q = Math.max(0, Math.floor(x0 / SAMPLE));
      q <= Math.min(lastSample, Math.ceil(x1 / SAMPLE));
      q++
    ) {
      const ry = yOf(q * SAMPLE);
      ext = above ? Math.min(ext, ry - hw - 4) : Math.max(ext, ry + hw + 4);
    }
    const edge = above ? Math.min(ext, s.y - s.size / 2 - 3) - 6 : Math.max(ext, s.y + s.size / 2 + 3) + 6;
    const box = { left: x0, right: x1, top: above ? edge - lh : edge, bottom: above ? edge : edge + lh };
    return { side: above ? 'above' : 'below', offset: edge - s.y, width: w, box };
  });

  const groups: LayoutGroup[] = inGroups.map((g, gi) => {
    const sx = signXs[gi] ?? 0;
    return {
      id: g.id,
      items: g.items,
      from: gi === 0 ? Number.NEGATIVE_INFINITY : sx,
      signAt: gi === 0 ? null : [sx, yOf(sx) - hw - 3],
    };
  });
  const signs: Sign[] = inGroups.flatMap((g, gi) => {
    const at = groups[gi]?.signAt;
    return at ? [groupSign(g, at[0], at[1], true, signWidth)] : [];
  });
  signs.push(endSignAt(input.endSign, mode, endSign[0], endSign[1], true, signWidth));

  /* a few small stones beside the bends */
  const stones: Stone[] = [];
  for (let sx = 380; sx < endX - 100; sx += 270) {
    const up = Math.floor(sx / 270) % 2 === 0;
    const by = yOf(sx) + (up ? -1 : 1) * (hw + 9 + seeded(sx, 3) * 6);
    const r = { left: sx - 12, right: sx + 12, top: by - 6, bottom: by + 6 };
    if (
      labels.some((l) => l.box && overlaps(l.box, r, 3)) ||
      stops.some((s) => Math.abs(s.x - sx) < 26) ||
      signs.some((sg) => Math.abs(sg.x - sx) < sg.width / 2 + 12)
    )
      continue;
    stones.push([sx, by, 3 + seeded(sx, 5) * 1.6, 2 + seeded(sx, 6)]);
    stones.push([
      sx + 8 + seeded(sx, 7) * 4,
      by + (up ? -3 : 3),
      2 + seeded(sx, 8),
      1.5 + seeded(sx, 9) * 0.8,
    ]);
  }

  const layout: RoadLayout = {
    desk: true,
    mode,
    stops,
    labels,
    groups,
    signs,
    stones: stones.map(stonePath).join(' ') || 'M0 0',
    road,
    trackW,
    trackH: H - STRIP_H,
    viewW,
    maxX: Math.max(0, trackW - viewW),
    focusX: Math.max(viewW * 0.58, Math.min(viewW - 190, 670)),
    stopStep: sp,
    endSign,
    endFade: [
      [endX - 130, 0],
      [endX, 0],
    ],
    ...litRoad(road, stops, current),
    extents: stops.map((s, i) => {
      const box = labels[i]?.box;
      return [
        Math.min(s.x - s.size / 2 - 10, box?.left ?? s.x),
        Math.max(s.x + s.size / 2 + 10, box?.right ?? s.x),
      ];
    }),
  };

  /* the overview strip maps the road to 610–632 (or juz 1–30) */
  const stripValue = rev ? input.years : (id: number) => id;
  return stripValue ? { ...layout, ...stripMapping(stops, trackW, stripValue, stripRange(mode)) } : layout;
}

function stripMapping(
  stops: readonly LayoutStop[],
  trackW: number,
  stripValue: (id: number) => number,
  [v0, v1]: [number, number],
) {
  const anchors: Point[] = [[0, v0], ...stops.map((s): Point => [s.x, stripValue(s.id)]), [trackW, v1]];
  const valueAt = (x: number) => {
    for (let a = 1; a < anchors.length; a++) {
      const [ax, av] = anchors[a - 1] ?? [0, v0];
      const [bx, bv] = anchors[a] ?? [trackW, v1];
      if (x <= bx) return av + ((bv - av) * (x - ax)) / Math.max(0.001, bx - ax);
    }
    return v1;
  };
  return {
    toStrip: (x: number) => Math.max(0, Math.min(1, (valueAt(x) - v0) / (v1 - v0))),
    fromStrip: (f: number) => {
      const v = v0 + f * (v1 - v0);
      for (let a = 1; a < anchors.length; a++) {
        const [ax, av] = anchors[a - 1] ?? [0, v0];
        const [bx, bv] = anchors[a] ?? [trackW, v1];
        if (v <= bv) return ax + ((bx - ax) * (v - av)) / Math.max(0.0001, bv - av);
      }
      return trackW;
    },
  };
}
