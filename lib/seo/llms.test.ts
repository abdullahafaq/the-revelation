import { describe, expect, it } from 'vitest';
import type { ChapterMeta } from '../quran/meta.ts';
import { buildLlmsFull } from './llms.ts';

describe('buildLlmsFull', () => {
  it('lists surahs in numerical order with URL, era, revelation order, ayah count and story line', () => {
    const meta: ChapterMeta[] = [
      {
        number: 96,
        versesCount: 19,
        revelationPlace: 'makkah',
        revelationOrder: 1,
        bismillahPre: true,
        pages: [597, 597],
        juz: [30],
      },
      {
        number: 1,
        versesCount: 7,
        revelationPlace: 'makkah',
        revelationOrder: 5,
        bismillahPre: false,
        pages: [1, 1],
        juz: [1],
      },
    ];
    const output = buildLlmsFull({
      site: {
        name: 'The Revelation',
        url: 'https://quranrevelation.org/',
        description: 'The Quran, as it unfolded.',
      },
      surahs: [
        { number: 1, line: 'The Opening, recited in every prayer.' },
        { number: 96, line: 'The first revelation, in Cave Hira, ~610.' },
      ],
      meta,
      order: [96, 68, 73, 74, 1],
    });
    expect(output).toContain('# The Revelation — All 114 Surahs');
    expect(output).toContain(
      '- [Surah 1](https://quranrevelation.org/quran/1) (Makkan, revealed 5th, 7 ayahs): The Opening, recited in every prayer.',
    );
    expect(output).toContain(
      '- [Surah 96](https://quranrevelation.org/quran/96) (Makkan, revealed 1st, 19 ayahs): The first revelation, in Cave Hira, ~610.',
    );
    expect(output.indexOf('Surah 1')).toBeLessThan(output.indexOf('Surah 96'));
  });
});
