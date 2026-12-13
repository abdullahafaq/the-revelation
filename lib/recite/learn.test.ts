import { describe, expect, it } from 'vitest';
import { learnSteps } from './learn.ts';

const at = (surah: number, ayah: number) => ({ surah, ayah });
const shape = (ayahs: { surah: number; ayah: number }[]) =>
  learnSteps(ayahs).map((s) => `${s.kind === 'listen' ? 'listen' : s.prompt} ${s.ayahs.map((a) => a.ayah)}`);

describe('learnSteps', () => {
  it('hears an ayah, then says it with less help each time', () => {
    expect(shape([at(112, 1)])).toEqual(['listen 1', 'text 1', 'first-word 1', 'memory 1']);
  });

  it('joins every second ayah to the one before it', () => {
    expect(shape([at(112, 1), at(112, 2), at(112, 3), at(112, 4)]).filter((s) => s.includes(','))).toEqual([
      'memory 1,2',
      'memory 3,4',
    ]);
  });

  it('never joins across surahs or over a gap', () => {
    expect(shape([at(112, 4), at(113, 1)]).some((s) => s.includes(','))).toBe(false);
    expect(shape([at(67, 2), at(67, 9)]).some((s) => s.includes(','))).toBe(false);
  });
});
