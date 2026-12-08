import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ayahCounts, type QuranMeta, qfRevelationOrder, quranMetaSchema } from './meta.ts';
import { verseKeyProblem } from './verse-key.ts';

const chapter = (number: number, versesCount: number, revelationOrder: number) => ({
  number,
  versesCount,
  revelationPlace: 'makkah' as const,
  revelationOrder,
  bismillahPre: true,
  pages: [1, 1] as [number, number],
  juz: [1],
});

const meta: QuranMeta = {
  source: 'test',
  fetched: '2026-12-08',
  chapters: [chapter(1, 7, 2), chapter(2, 286, 1)],
};

describe('QF metadata', () => {
  it('the committed snapshot matches its schema', () => {
    const file = JSON.parse(readFileSync(new URL('./meta.json', import.meta.url), 'utf8'));
    expect(quranMetaSchema.safeParse(file).success).toBe(true);
  });

  it('bounds-checks verse keys with the ayah counts', () => {
    const counts = ayahCounts(meta);
    expect(verseKeyProblem('1:7', counts)).toBeNull();
    expect(verseKeyProblem('1:8', counts)).toMatch(/past the end/);
    expect(verseKeyProblem('2:280-286', counts)).toBeNull();
    expect(verseKeyProblem('2:280-287', counts)).toMatch(/past the end/);
  });

  it('orders surahs by revelation', () => {
    expect(qfRevelationOrder(meta)).toEqual([2, 1]);
  });
});
