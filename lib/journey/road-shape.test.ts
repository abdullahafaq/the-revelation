import { describe, expect, it } from 'vitest';
import type { Point } from '../ui/road.ts';
import { resample, roadShape } from './road-shape.ts';

const line: Point[] = Array.from({ length: 60 }, (_, i) => [i * 8, Math.sin(i / 6) * 20]);

describe('resample', () => {
  it('spaces points a fixed step apart and keeps both ends', () => {
    const out = resample(
      [
        [0, 0],
        [100, 0],
      ],
      8,
    );
    expect(out[0]).toEqual([0, 0]);
    expect(out.at(-1)).toEqual([100, 0]);
    for (let i = 1; i < out.length - 1; i++) {
      const [ax] = out[i - 1] ?? [0, 0];
      const [bx] = out[i] ?? [0, 0];
      expect(bx - ax).toBeCloseTo(8);
    }
  });

  it('carries the step across the polyline corners', () => {
    const out = resample(
      [
        [0, 0],
        [5, 0],
        [5, 5],
        [5, 20],
      ],
      4,
    );
    expect(out.map(([x, y]) => x + y)).toEqual([0, 4, 8, 12, 16, 20, 24, 25]);
  });
});

describe('roadShape', () => {
  const road = roadShape(line, 16, 130);

  it('draws every layer as a closed outline', () => {
    for (const d of [road.shadow2, road.shadow1, road.edge, road.sand]) {
      expect(d.startsWith('M')).toBe(true);
      expect(d.endsWith(' Z')).toBe(true);
    }
  });

  it('measures the length along the centre line', () => {
    expect(road.cum).toHaveLength(line.length);
    expect(road.cum[0]).toBe(0);
    for (let i = 1; i < road.cum.length; i++) {
      expect(road.cum[i]).toBeGreaterThanOrEqual(road.cum[i - 1] ?? 0);
    }
  });

  it('traces the centre line as the track', () => {
    expect(road.track.startsWith('M0.0 0.0 L8.0')).toBe(true);
    expect(road.points).toBe(line);
  });

  it('is the same road every time', () => {
    expect(roadShape(line, 16, 130)).toEqual(road);
  });

  it('narrows towards the end only when tapered', () => {
    const width = (d: string) => {
      const nums = d
        .slice(1, -2)
        .split(' L')
        .map((p) => p.split(' ').map(Number));
      const first = nums[line.length - 1] ?? [0, 0];
      const last = nums[line.length] ?? [0, 0];
      return Math.hypot((first[0] ?? 0) - (last[0] ?? 0), (first[1] ?? 0) - (last[1] ?? 0));
    };
    expect(width(roadShape(line, 16, 130).sand)).toBeLessThan(width(roadShape(line, 16, 0).sand));
  });
});
