import { describe, expect, it } from 'vitest';
import type { MushafPagePayload } from './mushaf-lines.ts';
import { pageBounds } from './page-bounds.ts';

const word = (surah: number, ayah: number) => ({
  key: `${surah}:${ayah}`,
  surah,
  ayah,
  position: 1,
  charType: 'word' as const,
  text: '',
});

const page = (lines: MushafPagePayload['lines']): MushafPagePayload => ({
  page: 603,
  juz: 30,
  surahs: [109, 110],
  centered: false,
  lines,
});

describe('pageBounds', () => {
  it('reads the first and last ayah, past the headers between surahs', () => {
    expect(
      pageBounds(
        page([
          { lineNumber: 1, kind: 'header', surah: 109 },
          { lineNumber: 2, kind: 'bismillah', surah: 109 },
          { lineNumber: 3, kind: 'words', words: [word(109, 1), word(109, 6)] },
          { lineNumber: 4, kind: 'header', surah: 110 },
          { lineNumber: 5, kind: 'words', words: [word(110, 1), word(110, 3)] },
        ]),
      ),
    ).toEqual({ from: { surah: 109, ayah: 1 }, to: { surah: 110, ayah: 3 } });
  });

  it('is null for a page with no words', () => {
    expect(pageBounds(page([]))).toBeNull();
  });
});
