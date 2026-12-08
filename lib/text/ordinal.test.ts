import { describe, expect, it } from 'vitest';
import { ordinal } from './ordinal.ts';

describe('ordinal', () => {
  it('uses st, nd, rd and th', () => {
    expect([1, 2, 3, 4, 21, 22, 23, 101, 114].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '21st',
      '22nd',
      '23rd',
      '101st',
      '114th',
    ]);
  });

  it('uses th for 11 to 13, at any hundred', () => {
    expect([11, 12, 13, 111, 112, 113].map(ordinal)).toEqual([
      '11th',
      '12th',
      '13th',
      '111th',
      '112th',
      '113th',
    ]);
  });
});
