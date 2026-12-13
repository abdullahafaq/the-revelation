import { describe, expect, it } from 'vitest';
import type { AyahKey } from './passage.ts';
import { finishedAyahs, practiseResult, resultBySurah } from './practise-result.ts';

const keys = (...k: AyahKey[]) => new Set<AyahKey>(k);
const passage = [
  { surah: 111, fromAyah: 4, toAyah: 5 },
  { surah: 112, fromAyah: 1, toAyah: 4 },
];

describe('finishedAyahs', () => {
  it('takes an ayah as finished at its last word, or once the reciter has moved past it', () => {
    const finished = finishedAyahs(passage, keys('112:1', '112:2', '112:3'), keys('112:2'));
    expect([...finished].sort()).toEqual(['112:1', '112:2']);
  });

  it('does not let one surah finish another', () => {
    expect(finishedAyahs(passage, keys('111:4', '112:1'), keys()).size).toBe(0);
  });
});

describe('practiseResult', () => {
  const result = practiseResult({
    passage,
    recited: keys('111:4', '111:5', '112:1', '112:2', '112:3'),
    completed: keys('111:5', '112:1', '112:2'),
    hesitated: keys('111:5', '112:1'),
    slips: new Map<AyahKey, string>([['112:1', 'omitted_word']]),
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
      { surah: 111, clean: true, slipKeys: [], cleanKeys: ['111:4'] },
      { surah: 112, clean: false, slipKeys: ['112:1'], cleanKeys: ['112:2'] },
    ]);
  });
});
