import { describe, expect, it } from 'vitest';
import { catmullRom, pathData, pointsAlong, ramadanRoad, todayRoad } from './road.ts';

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

describe('todayRoad', () => {
  it('puts the stops between 10% and 90% of the width', () => {
    const road = todayRoad(400, 92, 5, 2);
    expect(road.stops).toHaveLength(5);
    expect(road.stops[0]?.[0]).toBeCloseTo(40, 0);
    expect(road.stops[4]?.[0]).toBeCloseTo(360, 0);
    expect(road.d.startsWith('M')).toBe(true);
  });

  it('centres a single stop and grows the gold stroke towards later stops', () => {
    expect(todayRoad(400, 92, 1, 0).stops[0]?.[0]).toBeCloseTo(200, 0);
    const golds = [0, 1, 2, 3, 4].map((i) => todayRoad(400, 92, 5, i).gold);
    expect(golds).toEqual([...golds].sort((a, b) => a - b));
    expect(golds[4]).toBeGreaterThan(golds[0] ?? 0);
  });
});
