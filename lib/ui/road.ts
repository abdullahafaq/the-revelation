export type Point = readonly [number, number];

/** A Catmull-Rom curve through `points`, sampled `steps` times per segment (the boards' jCatmull). */
export function catmullRom(points: readonly Point[], steps: number): Point[] {
  const out: Point[] = [];
  const at = (i: number): Point => points[Math.max(0, Math.min(points.length - 1, i))] ?? [0, 0];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const axis = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([axis(p0[0], p1[0], p2[0], p3[0]), axis(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const last = points.at(-1);
  if (last) out.push(last);
  return out;
}

/** `count` points spread evenly by length along a sampled path, from `from` to `to` of its length. */
export function pointsAlong(path: readonly Point[], count: number, from = 0.03, to = 0.97): Point[] {
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1] ?? [0, 0];
    const [bx, by] = path[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(bx - ax, by - ay));
  }
  const total = lengths.at(-1) ?? 0;
  const pointAt = (distance: number): Point => {
    let i = 1;
    while (i < lengths.length - 1 && (lengths[i] ?? 0) < distance) i++;
    const [ax, ay] = path[i - 1] ?? [0, 0];
    const [bx, by] = path[i] ?? [0, 0];
    const start = lengths[i - 1] ?? 0;
    const f = (distance - start) / Math.max(0.001, (lengths[i] ?? 0) - start);
    return [ax + (bx - ax) * f, ay + (by - ay) * f];
  };
  return Array.from({ length: count }, (_, k) =>
    pointAt(total * (from + ((to - from) * k) / Math.max(1, count - 1))),
  );
}

/** SVG path data through the samples. */
export function pathData(path: readonly Point[]): string {
  return path.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
}

/** The Ramadan card's road: one warm S across a `width` × 200 box (Landing board). */
export function ramadanRoad(width: number): Point[] {
  return catmullRom(
    [
      [16, 150],
      [width * 0.22, 70],
      [width * 0.5, 120],
      [width * 0.78, 170],
      [width - 16, 60],
    ],
    20,
  );
}

export interface TodayRoad {
  d: string;
  stops: Point[];
  /** Length along the road to the current stop: the gold stroke's dash. */
  gold: number;
}

/** Today's Journey card: a gently winding road across `width` × `height` with `count` stops (the board's tdRoad). */
export function todayRoad(width: number, height: number, count: number, current: number): TodayRoad {
  const cy = height * 0.55;
  const amp = 12;
  const controls: Point[] = Array.from({ length: 6 }, (_, i) => [
    -20 + ((width + 40) * i) / 5,
    cy + Math.sin(i * 1.7 + 0.6) * amp,
  ]);
  const path = catmullRom(controls, 24);
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1] ?? [0, 0];
    const [bx, by] = path[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(bx - ax, by - ay));
  }
  const total = lengths.at(-1) ?? 0;
  const at = (distance: number): Point => {
    let i = 1;
    while (i < lengths.length - 1 && (lengths[i] ?? 0) < distance) i++;
    const [ax, ay] = path[i - 1] ?? [0, 0];
    const [bx, by] = path[i] ?? [0, 0];
    const start = lengths[i - 1] ?? 0;
    const f = (distance - start) / Math.max(0.001, (lengths[i] ?? 0) - start);
    return [ax + (bx - ax) * f, ay + (by - ay) * f];
  };
  // Stops sit between 10% and 90% of the width; find each one's distance along the road.
  const distanceAtX = (x: number) => {
    let lo = 0;
    let hi = total;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      if (at(mid)[0] < x) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const distances = Array.from({ length: count }, (_, k) =>
    distanceAtX(width * (count === 1 ? 0.5 : 0.1 + (0.8 * k) / (count - 1))),
  );
  return { d: pathData(path), stops: distances.map(at), gold: distances[current] ?? 0 };
}
