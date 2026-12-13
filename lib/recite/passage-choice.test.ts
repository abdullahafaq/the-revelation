import { describe, expect, it } from 'vitest';
import { passageOfChoice } from './passage-choice.ts';

const surah = (number: number, versesCount: number) =>
  ({ number, versesCount }) as Parameters<typeof passageOfChoice>[1]['surahs'][number];
const data = {
  surahs: [surah(1, 7), surah(2, 286), surah(3, 200)],
  juzs: [
    {
      number: 1,
      name: '',
      passage: [
        { surah: 1, fromAyah: 1, toAyah: 7 },
        { surah: 2, fromAyah: 1, toAyah: 141 },
      ],
    },
    { number: 2, name: '', passage: [{ surah: 2, fromAyah: 142, toAyah: 252 }] },
  ],
  quickSets: [{ id: 'short', title: '', passage: [{ surah: 3, fromAyah: 1, toAyah: 200 }] }],
};

describe('passageOfChoice', () => {
  it('joins neighbouring juz into one stretch of each surah', () => {
    expect(passageOfChoice({ by: 'juz', from: 1, to: 2 }, data)).toEqual([
      { surah: 1, fromAyah: 1, toAyah: 7 },
      { surah: 2, fromAyah: 1, toAyah: 252 },
    ]);
  });

  it('reads a surah and a set, and leaves pages to the page data', () => {
    expect(passageOfChoice({ by: 'surah', surah: 2, from: 3, to: 5 }, data)).toEqual([
      { surah: 2, fromAyah: 3, toAyah: 5 },
    ]);
    expect(passageOfChoice({ by: 'set', id: 'short' }, data)).toEqual(data.quickSets[0]?.passage);
    expect(passageOfChoice({ by: 'page', from: 1, to: 1 }, data)).toBeNull();
  });
});
