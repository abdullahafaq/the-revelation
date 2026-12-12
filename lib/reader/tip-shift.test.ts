import { describe, expect, it } from 'vitest';
import { tipShift } from './tip-shift.ts';

describe('tipShift', () => {
  it('returns 0 when the tooltip already fits inside the viewport', () => {
    expect(tipShift(195, 120, 390)).toBe(0);
  });

  it('shifts right when a word sits near the left edge', () => {
    expect(tipShift(20, 120, 390)).toBe(48);
  });

  it('shifts left when a word sits near the right edge', () => {
    expect(tipShift(370, 120, 390)).toBe(-48);
  });

  it('respects a custom margin and centres a tip wider than the available width', () => {
    expect(tipShift(20, 120, 390, 12)).toBe(52);
    expect(tipShift(350, 400, 390)).toBe(-155);
  });
});
