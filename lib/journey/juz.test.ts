import { describe, expect, it } from 'vitest';
import type { JuzMeta } from '../quran/meta.ts';
import { juzRangeLabel, juzStart, stretchEnds } from './juz.ts';

const juzs: JuzMeta[] = [
  {
    number: 1,
    ranges: [
      { surah: 1, from: 1, to: 7 },
      { surah: 2, from: 1, to: 141 },
    ],
  },
  { number: 2, ranges: [{ surah: 2, from: 142, to: 252 }] },
  {
    number: 3,
    ranges: [
      { surah: 2, from: 253, to: 286 },
      { surah: 3, from: 1, to: 92 },
    ],
  },
];
const names = new Map([
  [1, 'One'],
  [2, 'Two'],
  [3, 'Three'],
]);

describe('juzRangeLabel', () => {
  it('names the first and last ayah of a juz inside one surah', () => {
    expect(juzRangeLabel(2, juzs, names)).toBe('Two 2:142 – Two 2:252');
  });

  it('runs from the first range to the last across surahs', () => {
    expect(juzRangeLabel(3, juzs, names)).toBe('Two 2:253 – Three 3:92');
  });

  it('falls back to the surah number for a missing name, and is empty for an unknown juz', () => {
    expect(juzRangeLabel(1, juzs, new Map())).toBe('1 1:1 – 2 2:141');
    expect(juzRangeLabel(9, juzs, names)).toBe('');
  });
});

describe('juzStart', () => {
  it('is the first ayah of the juz', () => {
    expect(juzStart(3, juzs)).toEqual({ surah: 2, ayah: 253 });
    expect(juzStart(9, juzs)).toBeNull();
  });
});

describe('stretchEnds', () => {
  it('is the first surah of its first juz and the last surah of its last juz', () => {
    expect(stretchEnds({ j0: 1, j1: 3 }, juzs)).toEqual({ first: 1, last: 3 });
    expect(stretchEnds({ j0: 2, j1: 2 }, juzs)).toEqual({ first: 2, last: 2 });
  });

  it('is null when a juz is unknown', () => {
    expect(stretchEnds({ j0: 2, j1: 9 }, juzs)).toBeNull();
  });
});
