import { describe, expect, it } from 'vitest';
import { getRevelationOrder, neighbours } from './revelation-order.ts';

describe('neighbours', () => {
  const order = getRevelationOrder();

  it('has no previous surah for the first revealed', () => {
    expect(neighbours(96)).toMatchObject({ prev: null, index: 0 });
    expect(neighbours(96).next).toBe(68);
  });

  it('has no next surah for the last revealed', () => {
    expect(neighbours(110).next).toBeNull();
  });

  it('has no neighbours for a surah outside the order', () => {
    expect(neighbours(0)).toEqual({ prev: null, next: null, index: -1 });
  });

  it('returns the order neighbours of a middle surah', () => {
    const i = 50;
    const n = order[i] as number;
    expect(neighbours(n)).toEqual({ prev: order[i - 1], next: order[i + 1], index: i });
  });
});
