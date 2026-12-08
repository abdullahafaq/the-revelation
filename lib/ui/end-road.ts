import type { Point } from './road.ts';

const STEPS = 60;

/** Two cubic segments as x0,y0,cx1,cy1,cx2,cy2,x1,y1 (the Surah board's SU_ROAD). */
const SEGMENTS = [
  [-10, 80, 120, 40, 200, 98, 260, 72],
  [260, 72, 320, 46, 420, 36, 530, 60],
] as const;

const cubic = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

const samples: Point[] = SEGMENTS.flatMap((s) =>
  Array.from({ length: STEPS + 1 }, (_, i): Point => {
    const t = i / STEPS;
    return [cubic(s[0], s[2], s[4], s[6], t), cubic(s[1], s[3], s[5], s[7], t)];
  }),
);

/** The road's height at `x`, for placing stops and the era sign (the board's suRoadY). */
export const roadY = (x: number): number => {
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1] as Point;
    const b = samples[i] as Point;
    if (b[0] >= x) return a[1] + ((b[1] - a[1]) * (x - a[0])) / Math.max(0.001, b[0] - a[0]);
  }
  return 60;
};

const toPath = (points: readonly Point[]) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

/**
 * The end-of-surah road in the board's 520 x 110 viewBox. The component scales it with the SVG
 * viewBox and leaves a stop out when there is no neighbour on that side.
 */
export function endRoad(): {
  d: string;
  viewBox: { width: number; height: number };
  stopX: { prev: number; here: number; next: number };
  flow(from: number, to: number): { d: string; len: number };
} {
  return {
    d: toPath(samples),
    viewBox: { width: 520, height: 110 },
    stopX: { prev: 95, here: 260, next: 425 },
    flow(from, to) {
      const part = samples.filter(([x]) => x >= from && x <= to);
      let len = 0;
      for (let i = 1; i < part.length; i++) {
        const a = part[i - 1] as Point;
        const b = part[i] as Point;
        len += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      return { d: toPath(part), len: Math.ceil(len) + 2 };
    },
  };
}
