import { expect, it } from 'vitest';
import type { TodaySurah } from './types';
import { surahOf } from './view';

const surah = (number: number) => ({ number }) as TodaySurah;

it('finds a surah by its number, first and last included', () => {
  const surahs = Array.from({ length: 114 }, (_, i) => surah(i + 1));
  for (const n of [1, 67, 114]) expect(surahOf({ surahs }, n).number).toBe(n);
});
