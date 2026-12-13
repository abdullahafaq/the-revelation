import { describe, expect, it } from 'vitest';
import { formatDuration, formatElapsed, reasonLong, reasonShort } from './summary.ts';

const copy = {
  whyWordOne: 'one',
  whyWordMany: '{n} words',
  whySkipped: 'skipped',
  whyPausedTwo: 'twice',
  whyPausedMany: '{n} times',
  endOneWord: 'a word',
  endOmittedWord: 'missed',
  endWords: '{n} words',
  endPaused: 'paused',
  durationMinutes: '{m} min {s} s',
  durationSeconds: '{s} s',
};
const ayah = (outcome: 'slip' | 'hesitated', errors: string[] = []) => ({
  key: '67:6' as const,
  surah: 67,
  ayah: 6,
  outcome,
  errors,
});

describe('summary wording', () => {
  it('gives the plain reason, short and long, with a fallback', () => {
    expect(reasonShort({ reason: 'word', count: 1 }, copy)).toBe('one');
    expect(reasonShort({ reason: 'word', count: 3 }, copy)).toBe('3 words');
    expect(reasonShort({ reason: 'paused', count: 2 }, copy)).toBe('twice');
    expect(reasonShort({ reason: 'paused', count: 4 }, copy)).toBe('4 times');
    expect(reasonLong(ayah('slip', ['omitted_word']), copy)).toBe('missed');
    expect(reasonLong(ayah('slip', ['something_new']), copy)).toBe('a word');
    expect(reasonLong(ayah('slip', ['omitted_word', 'wrong_word']), copy)).toBe('2 words');
    expect(reasonLong(ayah('hesitated'), copy)).toBe('paused');
  });

  it('formats time as M:SS and in words', () => {
    expect([0, 45, 134].map(formatElapsed)).toEqual(['0:00', '0:45', '2:14']);
    expect([9, 72].map((s) => formatDuration(s, copy))).toEqual(['9 s', '1 min 12 s']);
  });
});
