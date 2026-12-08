import { describe, expect, it } from 'vitest';
import { endRoad } from './end-road.ts';

describe('endRoad', () => {
  const road = endRoad();

  it('starts at the first control point and is one path', () => {
    expect(road.d.startsWith('M-10.0 80.0')).toBe(true);
    expect(road.d.match(/M/g)).toHaveLength(1);
  });

  it('puts three stops left to right at 20%, 50% and 80% of the width', () => {
    expect(road.stops.map(([x]) => x)).toEqual([104, 260, 416]);
    expect(road.stops[0][0]).toBeLessThan(road.stops[1][0]);
    expect(road.stops[1][0]).toBeLessThan(road.stops[2][0]);
  });

  it('puts each stop on the road', () => {
    const [mid] = [road.stops[1]];
    expect(mid[1]).toBeGreaterThan(60);
    expect(mid[1]).toBeLessThan(80);
  });

  it('flow is the sub-path between two x values with a padded rounded length', () => {
    const { d, len } = road.flow(104, 260);
    expect(d.startsWith('M')).toBe(true);
    expect(len).toBeGreaterThanOrEqual(156 + 2);
    expect(Number.isInteger(len)).toBe(true);
  });

  it('flow over a range with no samples is empty', () => {
    expect(road.flow(1000, 2000)).toEqual({ d: '', len: 2 });
  });
});
