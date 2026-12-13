import { describe, expect, it } from 'vitest';
import {
  ayahsOf,
  countAyahs,
  isValidPassage,
  passageBetween,
  passageOfAyahs,
  pickTestStart,
  placeInPassage,
  sliceAyahs,
} from './passage.ts';

const COUNTS: Record<number, number> = { 110: 3, 111: 5, 112: 4, 113: 5, 114: 6 };
const count = (s: number) => COUNTS[s];

describe('passageBetween', () => {
  it('stays in one surah', () => {
    expect(passageBetween({ surah: 112, ayah: 2 }, { surah: 112, ayah: 3 }, count)).toEqual([
      { surah: 112, fromAyah: 2, toAyah: 3 },
    ]);
  });

  it('splits where the surah changes, taking whole surahs between', () => {
    expect(passageBetween({ surah: 111, ayah: 4 }, { surah: 113, ayah: 2 }, count)).toEqual([
      { surah: 111, fromAyah: 4, toAyah: 5 },
      { surah: 112, fromAyah: 1, toAyah: 4 },
      { surah: 113, fromAyah: 1, toAyah: 2 },
    ]);
  });

  it('is empty when the ends are out of order or unknown', () => {
    expect(passageBetween({ surah: 112, ayah: 3 }, { surah: 112, ayah: 1 }, count)).toEqual([]);
    expect(passageBetween({ surah: 113, ayah: 1 }, { surah: 112, ayah: 1 }, count)).toEqual([]);
    expect(passageBetween({ surah: 1, ayah: 1 }, { surah: 2, ayah: 1 }, count)).toEqual([]);
  });
});

describe('passageOfAyahs', () => {
  it('takes only the ayahs missed, never what lies between them', () => {
    expect(passageOfAyahs(['67:9', '67:2', '67:3', '2:255', '67:2'])).toEqual([
      { surah: 2, fromAyah: 255, toAyah: 255 },
      { surah: 67, fromAyah: 2, toAyah: 3 },
      { surah: 67, fromAyah: 9, toAyah: 9 },
    ]);
  });

  it('ignores anything that is not a verse key', () => {
    expect(passageOfAyahs(['x', '1:'])).toEqual([]);
  });
});

describe('counting through a passage', () => {
  const passage = [
    { surah: 111, fromAyah: 4, toAyah: 5 },
    { surah: 112, fromAyah: 1, toAyah: 4 },
  ];

  it('counts and places ayahs across surahs', () => {
    expect(countAyahs(passage)).toBe(6);
    expect(ayahsOf(passage)).toHaveLength(6);
    expect(placeInPassage(passage, { surah: 112, ayah: 1 })).toBe(3);
    expect(placeInPassage(passage, { surah: 113, ayah: 1 })).toBeNull();
  });

  it('cuts a question that crosses a surah', () => {
    expect(sliceAyahs(passage, 1, 3)).toEqual([
      { surah: 111, fromAyah: 5, toAyah: 5 },
      { surah: 112, fromAyah: 1, toAyah: 2 },
    ]);
  });
});

describe('pickTestStart', () => {
  const passage = [{ surah: 2, fromAyah: 1, toAyah: 10 }];

  it('always leaves the whole question inside the passage', () => {
    expect(pickTestStart(passage, 5, null, () => 0)).toBe(0);
    expect(pickTestStart(passage, 5, null, () => 0.999)).toBe(5);
  });

  it('never asks the same start twice in a row', () => {
    for (let r = 0; r < 1; r += 0.05) expect(pickTestStart(passage, 5, 3, () => r)).not.toBe(3);
  });

  it('starts a short passage at its beginning', () => {
    expect(pickTestStart([{ surah: 112, fromAyah: 1, toAyah: 4 }], 5, null, () => 0.9)).toBe(0);
  });
});

describe('isValidPassage', () => {
  it('refuses ayahs past the surah', () => {
    expect(isValidPassage([{ surah: 112, fromAyah: 1, toAyah: 4 }], count)).toBe(true);
    expect(isValidPassage([{ surah: 112, fromAyah: 1, toAyah: 9 }], count)).toBe(false);
    expect(isValidPassage([], count)).toBe(false);
  });
});
