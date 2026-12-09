import { type Point, pathData } from '../ui/road.ts';

/** The board's soft unevenness for the road's edges (jN): `t` is length along the road, `s` a seed. */
const wobble = (t: number, s: number) =>
  Math.sin(t / 37 + s) * 1.1 + Math.sin(t / 13.3 + s * 2.1) * 0.65 + Math.sin(t / 5.1 + s * 3.7) * 0.3;

/** A dense polyline resampled at a fixed `step` along its length (the board's jResample). */
export function resample(points: readonly Point[], step: number): Point[] {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return [];
  const out: Point[] = [first];
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] ?? first;
    const [bx, by] = points[i] ?? first;
    const seg = Math.hypot(bx - ax, by - ay);
    let pos = step - acc;
    while (pos <= seg) {
      const f = pos / seg;
      out.push([ax + (bx - ax) * f, ay + (by - ay) * f]);
      pos += step;
    }
    acc = seg - (pos - step);
  }
  out.push(last);
  return out;
}

export interface RoadShape {
  shadow2: string;
  shadow1: string;
  edge: string;
  sand: string;
  /** The centre line, for the dashed track. */
  track: string;
  /** Length along the road at each point. */
  cum: number[];
  points: readonly Point[];
}

/** The painted road from its centre line: soft shadows, worn edge, sand (the board's jRoad). */
export function roadShape(points: readonly Point[], halfWidth: number, taper: number): RoadShape {
  const n = points.length;
  const nx: number[] = [];
  const ny: number[] = [];
  const cum: number[] = [0];
  const at = (i: number): Point => points[Math.max(0, Math.min(n - 1, i))] ?? [0, 0];
  for (let i = 0; i < n; i++) {
    const a = at(i - 1);
    const b = at(i + 1);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    nx.push(-dy / l);
    ny.push(dx / l);
    if (i) {
      const [px, py] = at(i - 1);
      const [qx, qy] = at(i);
      cum.push((cum[i - 1] ?? 0) + Math.hypot(qx - px, qy - py));
    }
  }
  const total = cum[n - 1] ?? 0;
  const outline = (w: number, seed: number, oy: number) => {
    const left: Point[] = [];
    const right: Point[] = [];
    for (let k = 0; k < n; k++) {
      const t = cum[k] ?? 0;
      const tf = taper ? 0.22 + 0.78 * Math.max(0, Math.min(1, (total - t) / taper)) ** 0.7 : 1;
      const wl = (w + wobble(t, seed)) * tf;
      const wr = (w + wobble(t, seed + 5.3)) * tf;
      const [x, y] = at(k);
      const ux = nx[k] ?? 0;
      const uy = ny[k] ?? 0;
      left.push([x + ux * wl, y + uy * wl + oy]);
      right.push([x - ux * wr, y - uy * wr + oy]);
    }
    return `${pathData([...left, ...right.reverse()])} Z`;
  };
  return {
    shadow2: outline(halfWidth + 15, 9.1, 7),
    shadow1: outline(halfWidth + 8, 4.2, 4),
    edge: outline(halfWidth + 3.6, 1.7, 0),
    sand: outline(halfWidth, 0.3, 0),
    track: pathData(points),
    cum,
    points,
  };
}
