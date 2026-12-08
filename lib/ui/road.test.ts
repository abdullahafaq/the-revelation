import { describe, expect, it } from 'vitest';
import { catmullRom, pathData, pointsAlong, ramadanRoad } from './road.ts';

describe('the Ramadan road', () => {
  it('passes through its control points', () => {
    const curve = catmullRom(
      [
        [0, 0],
        [10, 10],
        [20, 0],
      ],
      4,
    );
    expect(curve[0]).toEqual([0, 0]);
    expect(curve[4]).toEqual([10, 10]);
    expect(curve.at(-1)).toEqual([20, 0]);
  });

  it('spreads stops evenly by length', () => {
    const line = [
      [0, 0],
      [100, 0],
    ] as const;
    const stops = pointsAlong(line, 3, 0, 1);
    expect(stops.map(([x]) => Math.round(x))).toEqual([0, 50, 100]);
  });

  it('puts thirty stops on the road, inside its box', () => {
    const stops = pointsAlong(ramadanRoad(520), 30);
    expect(stops).toHaveLength(30);
    for (const [x, y] of stops) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(520);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(200);
    }
    expect(pathData(ramadanRoad(520))).toMatch(/^M16\.0 150\.0 L/);
  });
});
