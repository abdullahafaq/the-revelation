import { describe, expect, it } from 'vitest';
import { passageLabel } from './passage-label.ts';

const COPY = {
  passageOne: '{surah} {ayah}',
  passagePart: '{surah} {from}–{to}',
  passageAcross: '{from} to {to}',
  passageScattered: '{n} verses',
};
const label = (parts: [number, number, number][]) =>
  passageLabel(
    parts.map(([surah, fromAyah, toAyah]) => ({ surah, fromAyah, toAyah })),
    (s) => `S${s}`,
    COPY,
  );

describe('passageLabel', () => {
  it('names one ayah, one stretch, and a stretch across surahs', () => {
    expect(label([[67, 3, 3]])).toBe('S67 3');
    expect(label([[67, 1, 30]])).toBe('S67 1–30');
    expect(
      label([
        [67, 20, 30],
        [68, 1, 16],
      ]),
    ).toBe('S67 20 to S68 16');
  });

  it('counts ayahs that are not one stretch', () => {
    expect(
      label([
        [67, 2, 3],
        [67, 9, 9],
      ]),
    ).toBe('3 verses');
  });
});
