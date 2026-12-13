import { describe, expect, it } from 'vitest';
import type { AyahKey } from './passage.ts';
import { practiseResult, resultBySurah } from './practise-result.ts';

const keys = (...k: AyahKey[]) => new Set<AyahKey>(k);
const passage = [
  { surah: 111, fromAyah: 4, toAyah: 5 },
  { surah: 112, fromAyah: 1, toAyah: 4 },
];

describe('practiseResult', () => {
  const result = practiseResult({
    passage,
    finished: keys('111:4', '111:5', '112:1', '112:2'),
    hesitated: keys('111:5', '112:1'),
    slips: new Map<AyahKey, string[]>([['112:1', ['omitted_word', 'wrong_word']]]),
    heard: true,
    elapsedSeconds: 41.6,
  });

  it('gives every ayah one outcome, a slip outweighing a hesitation', () => {
    expect(result.ayahs.map((a) => a.outcome)).toEqual([
      'clean',
      'hesitated',
      'slip',
      'clean',
      'open',
      'open',
    ]);
    expect([result.clean, result.hesitated, result.slips.length, result.finished]).toEqual([2, 1, 1, 4]);
    expect(result.elapsedSeconds).toBe(42);
  });

  it('counts an ayah cut short neither clean nor slipped', () => {
    expect(result.ayahs.find((a) => a.key === '112:3')?.outcome).toBe('open');
  });

  it('splits by surah for the log', () => {
    expect(resultBySurah(result)).toEqual([
      {
        surah: 111,
        clean: true,
        slipKeys: [],
        detail: { clean: ['111:4'], paused: ['111:5'], slipped: {} },
      },
      {
        surah: 112,
        clean: false,
        slipKeys: ['112:1'],
        detail: { clean: ['112:2'], paused: [], slipped: { '112:1': { words: 2, skipped: false } } },
      },
    ]);
  });
});
