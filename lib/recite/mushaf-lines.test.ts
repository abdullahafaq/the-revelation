import { describe, expect, it } from 'vitest';
import { buildMushafPageLines, type RawMushafVerse } from './mushaf-lines.ts';

function makeVerse(surah: number, ayah: number, lines: number[], juz = 1): RawMushafVerse {
  return {
    key: `${surah}:${ayah}`,
    surah,
    ayah,
    juz,
    words: lines.map((lineNumber, idx) => ({
      position: idx + 1,
      charType: idx === lines.length - 1 ? 'end' : 'word',
      text: `w${idx + 1}`,
      lineNumber,
    })),
  };
}

describe('buildMushafPageLines', () => {
  it('page 1 (Al-Fatihah): header on L1, no separate bismillah, words on L2..L8, centered', () => {
    const verses = [makeVerse(1, 1, [2, 2]), makeVerse(1, 2, [3, 3]), makeVerse(1, 7, [7, 8])];
    const res = buildMushafPageLines(1, verses);
    expect(res.centered).toBe(true);
    expect(res.lines[0]).toEqual({ lineNumber: 1, kind: 'header', surah: 1 });
    expect(res.lines.some((l) => l.kind === 'bismillah')).toBe(false);
    expect(res.lines.find((l) => l.lineNumber === 2)?.kind).toBe('words');
  });

  it('page 2 (Al-Baqarah start): header L1, bismillah L2, words L3..L8, centered', () => {
    const verses = [makeVerse(2, 1, [3, 3]), makeVerse(2, 5, [8, 8])];
    const res = buildMushafPageLines(2, verses);
    expect(res.centered).toBe(true);
    expect(res.lines[0]).toEqual({ lineNumber: 1, kind: 'header', surah: 2 });
    expect(res.lines[1]).toEqual({ lineNumber: 2, kind: 'bismillah', surah: 2 });
    expect(res.lines[2]?.lineNumber).toBe(3);
  });

  it('page 3 (mid-surah): 15 word lines, no header or bismillah', () => {
    const verses = Array.from({ length: 15 }, (_, i) => makeVerse(2, i + 6, [i + 1, i + 1]));
    const res = buildMushafPageLines(3, verses);
    expect(res.centered).toBe(false);
    expect(res.lines).toHaveLength(15);
    expect(res.lines.every((l) => l.kind === 'words')).toBe(true);
  });

  it('page 50 (Ali Imran start): header L1, bismillah L2, words L3..L15', () => {
    const verses = [
      makeVerse(3, 1, [3, 3], 3),
      ...Array.from({ length: 12 }, (_, i) => makeVerse(3, i + 2, [i + 4, i + 4], 3)),
    ];
    const res = buildMushafPageLines(50, verses);
    expect(res.lines).toHaveLength(15);
    expect(res.lines[0]).toEqual({ lineNumber: 1, kind: 'header', surah: 3 });
    expect(res.lines[1]).toEqual({ lineNumber: 2, kind: 'bismillah', surah: 3 });
  });

  it('page 106 (Al-Maidah starts mid-page at L8): L1..L5 words, L6 header, L7 bismillah, L8..L15 words', () => {
    const verses = [
      makeVerse(4, 176, [1, 2, 3, 4, 5], 6),
      makeVerse(5, 1, [8, 9, 10, 11], 6),
      makeVerse(5, 2, [12, 13, 14, 15], 6),
    ];
    const res = buildMushafPageLines(106, verses);
    expect(res.lines).toHaveLength(15);
    expect(res.lines.find((l) => l.lineNumber === 6)).toEqual({ lineNumber: 6, kind: 'header', surah: 5 });
    expect(res.lines.find((l) => l.lineNumber === 7)).toEqual({ lineNumber: 7, kind: 'bismillah', surah: 5 });
  });

  it('page 507 (Muhammad starts at L2 because header was on p506 L15): L1 is bismillah only', () => {
    const verses = [
      makeVerse(47, 1, [2, 3], 26),
      ...Array.from({ length: 12 }, (_, i) => makeVerse(47, i + 2, [i + 4, i + 4], 26)),
    ];
    const res = buildMushafPageLines(507, verses);
    expect(res.lines).toHaveLength(15);
    expect(res.lines[0]).toEqual({ lineNumber: 1, kind: 'bismillah', surah: 47 });
    expect(res.lines.some((l) => l.kind === 'header')).toBe(false);
  });

  it('page 604 (3 surahs: 112@L3, 113@L7, 114@L12): places all 3 headers and 3 bismillahs', () => {
    const verses = [
      makeVerse(112, 1, [3, 3], 30),
      makeVerse(112, 4, [4, 4], 30),
      makeVerse(113, 1, [7, 8], 30),
      makeVerse(113, 5, [9, 9], 30),
      makeVerse(114, 1, [12, 13], 30),
      makeVerse(114, 6, [14, 15], 30),
    ];
    const res = buildMushafPageLines(604, verses);
    expect(res.lines).toHaveLength(15);
    expect(res.lines.find((l) => l.lineNumber === 1)).toEqual({ lineNumber: 1, kind: 'header', surah: 112 });
    expect(res.lines.find((l) => l.lineNumber === 2)).toEqual({
      lineNumber: 2,
      kind: 'bismillah',
      surah: 112,
    });
    expect(res.lines.find((l) => l.lineNumber === 5)).toEqual({ lineNumber: 5, kind: 'header', surah: 113 });
    expect(res.lines.find((l) => l.lineNumber === 6)).toEqual({
      lineNumber: 6,
      kind: 'bismillah',
      surah: 113,
    });
    expect(res.lines.find((l) => l.lineNumber === 10)).toEqual({
      lineNumber: 10,
      kind: 'header',
      surah: 114,
    });
    expect(res.lines.find((l) => l.lineNumber === 11)).toEqual({
      lineNumber: 11,
      kind: 'bismillah',
      surah: 114,
    });
  });
});
