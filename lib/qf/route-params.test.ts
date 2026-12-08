import { describe, expect, it } from 'vitest';
import { parseRouteInt } from './route-params.ts';

describe('parseRouteInt', () => {
  it('accepts a canonical integer inside the bounds', () => {
    expect(parseRouteInt('2', 1, 114)).toBe(2);
    expect(parseRouteInt('1', 1, 114)).toBe(1);
    expect(parseRouteInt('114', 1, 114)).toBe(114);
  });

  it('rejects numbers outside the bounds', () => {
    expect(parseRouteInt('0', 1, 114)).toBeNull();
    expect(parseRouteInt('115', 1, 114)).toBeNull();
  });

  it('rejects anything that is not a plain decimal integer', () => {
    for (const raw of ['2.5', '02x', '02', '', ' 2', '2 ', '+2', '-1', '1e2', '0x10', 'abc', '٢']) {
      expect(parseRouteInt(raw, 1, 114)).toBeNull();
    }
  });

  it('rejects integers too large to be exact', () => {
    expect(parseRouteInt('99999999999999999999', 1, Number.MAX_SAFE_INTEGER)).toBeNull();
  });
});
