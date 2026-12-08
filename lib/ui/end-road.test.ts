import { describe, expect, it } from 'vitest';
import { endRoad, roadY } from './end-road.ts';

describe('endRoad', () => {
  const road = endRoad();

  it('starts at the first control point and is one path', () => {
    expect(road.d.startsWith('M-10.0 80.0')).toBe(true);
    expect(road.d.match(/M/g)).toHaveLength(1);
  });

  it('uses the board stops, left to right, in the 520 x 110 viewBox', () => {
    expect(road.stopX).toEqual({ prev: 95, here: 260, next: 425 });
    expect(road.viewBox).toEqual({ width: 520, height: 110 });
  });

  it('puts the road at a sensible height at each stop and the era sign', () => {
    for (const x of [95, 260, 343, 425]) {
      expect(roadY(x)).toBeGreaterThan(30);
      expect(roadY(x)).toBeLessThan(90);
    }
  });

  it('flow is the sub-path between two x values with a padded rounded length', () => {
    const { d, len } = road.flow(95, 260);
    expect(d.startsWith('M')).toBe(true);
    expect(len).toBeGreaterThan(150);
    expect(Number.isInteger(len)).toBe(true);
  });

  it('flow over a range with no samples is empty', () => {
    expect(road.flow(1000, 2000)).toEqual({ d: '', len: 2 });
  });
});
