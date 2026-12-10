import type { Point } from '../ui/road.ts';

/** The Profile board's road: one fixed 1000 by 150 box, stretched to the card's width. */
export const PROFILE_ROAD_D = 'M-20 104 C150 60 300 128 480 92 S760 46 1020 84';

const BOX_W = 1000;
const BOX_H = 150;
const SEGMENTS: readonly (readonly [number, number, number, number, number, number, number, number])[] = [
  [-20, 104, 150, 60, 300, 128, 480, 92],
  [480, 92, 660, 56, 760, 46, 1020, 84],
];
const SAMPLES = 80;
const ROAD_END_Y = 84;

function cubic(a: number, b: number, c: number, d: number, t: number): number {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

const samples: Point[] = SEGMENTS.flatMap(([x0, y0, x1, y1, x2, y2, x3, y3]) =>
  Array.from({ length: SAMPLES + 1 }, (_, i): Point => {
    const t = i / SAMPLES;
    return [cubic(x0, x1, x2, x3, t), cubic(y0, y1, y2, y3, t)];
  }),
);

/** The road's height at x, read between its sampled points (the board's pfRoadY). */
export function roadY(x: number): number {
  for (let i = 1; i < samples.length; i++) {
    const [bx, by] = samples[i] ?? [0, 0];
    if (bx >= x) {
      const [ax, ay] = samples[i - 1] ?? [0, 0];
      return ay + ((by - ay) * (x - ax)) / Math.max(0.001, bx - ax);
    }
  }
  return ROAD_END_Y;
}

export interface StopPosition {
  /** 0 to 100, of the box's width and height. */
  left: number;
  top: number;
}

function stopXs(count: number, narrow: boolean): number[] {
  const from = narrow ? 100 : 70;
  const span = narrow ? 800 : 860;
  return Array.from({ length: count }, (_, i) => from + (i * span) / Math.max(1, count - 1));
}

function place(x: number): StopPosition {
  return { left: (x / BOX_W) * 100, top: (roadY(x) / BOX_H) * 100 };
}

/** Where `count` stops sit along the road: wider margins on the narrow card (the board's xs). */
export function stopPositions(count: number, narrow: boolean): StopPosition[] {
  return stopXs(count, narrow).map(place);
}

/** Where the sign between stop `index - 1` and stop `index` stands (the board's era signs). */
export function signPosition(count: number, narrow: boolean, index: number): StopPosition {
  const xs = stopXs(count, narrow);
  return place(((xs[index - 1] ?? 0) + (xs[index] ?? 0)) / 2);
}
