import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ayahCounts,
  juzCoverageProblem,
  juzSurahs,
  type QuranMeta,
  qfRevelationOrder,
  quranMetaSchema,
} from './meta.ts';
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
  juzs: [],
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

  it('lists the surahs each juz touches', () => {
    const juzs = [
      {
        number: 1,
        ranges: [
          { surah: 1, from: 1, to: 7 },
          { surah: 2, from: 1, to: 9 },
        ],
      },
      { number: 2, ranges: [{ surah: 2, from: 10, to: 286 }] },
    ];
    expect(juzSurahs({ ...meta, juzs })).toEqual(
      new Map([
        [1, [1, 2]],
        [2, [2]],
      ]),
    );
  });

  describe('juz coverage', () => {
    const tiny = (ranges: { surah: number; from: number; to: number }[][]): QuranMeta => ({
      ...meta,
      chapters: [chapter(1, 3, 1), chapter(2, 4, 2)],
      juzs: ranges.map((r, i) => ({ number: i + 1, ranges: r })),
    });

    it('accepts ranges that tile every ayah once', () => {
      const ok = tiny([
        [
          { surah: 1, from: 1, to: 3 },
          { surah: 2, from: 1, to: 2 },
        ],
        [{ surah: 2, from: 3, to: 4 }],
      ]);
      expect(juzCoverageProblem(ok)).toBeNull();
    });

    it('reports a gap, an overlap and a short tail', () => {
      expect(
        juzCoverageProblem(tiny([[{ surah: 1, from: 1, to: 2 }], [{ surah: 1, from: 4, to: 4 }]])),
      ).toMatch(/expected 1:3/);
      expect(
        juzCoverageProblem(tiny([[{ surah: 1, from: 1, to: 3 }], [{ surah: 1, from: 3, to: 3 }]])),
      ).toMatch(/expected 2:1/);
      expect(juzCoverageProblem(tiny([[{ surah: 1, from: 1, to: 3 }]]))).toMatch(/stop before 2:1/);
    });

    it('the committed snapshot covers every ayah exactly once', () => {
      const file = JSON.parse(readFileSync(new URL('./meta.json', import.meta.url), 'utf8'));
      expect(juzCoverageProblem(quranMetaSchema.parse(file))).toBeNull();
    });
  });
});
