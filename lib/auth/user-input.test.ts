import { describe, expect, it } from 'vitest';
import { ACTIVITY_RANGES_MAX, ACTIVITY_SECONDS_MAX } from '../progress/activity-limits.ts';
import { activityBody, goalBody, noteBody, positionBody, singleVerseKey, verseKey } from './user-input.ts';

describe('verse keys from the browser', () => {
  it('accepts a verse or a range inside its surah', () => {
    for (const key of ['1:1', '2:255', '2:255-257', '114:6'])
      expect(verseKey.safeParse(key).success).toBe(true);
  });

  it('refuses malformed keys and keys past the end of the surah', () => {
    for (const key of [null, 4, '', '0:1', '115:1', '1:0', '1:8', '2:257-255', '68:4 ', ' 68:4', '68:04x']) {
      expect(verseKey.safeParse(key).success).toBe(false);
    }
  });

  it('answers the canonical spelling', () => {
    expect(verseKey.parse('068:004')).toBe('68:4');
    expect(verseKey.parse('68:4-4')).toBe('68:4');
    expect(verseKey.parse('002:255-257')).toBe('2:255-257');
    expect(singleVerseKey.parse('068:04-004')).toBe('68:4');
  });

  it('takes only a single verse where one is needed', () => {
    expect(singleVerseKey.safeParse('68:4').success).toBe(true);
    expect(singleVerseKey.safeParse('68:4-4').success).toBe(true);
    expect(singleVerseKey.safeParse('68:4-5').success).toBe(false);
  });
});

describe('noteBody', () => {
  it('trims the text and needs 6 to 10,000 characters of it', () => {
    expect(noteBody.parse({ key: '68:4', text: '  a thought  ' })).toEqual({
      key: '68:4',
      text: 'a thought',
    });
    expect(noteBody.safeParse({ key: '68:4', text: '12345' }).success).toBe(false);
    expect(noteBody.safeParse({ key: '68:4', text: '   12345     ' }).success).toBe(false);
    expect(noteBody.safeParse({ key: '68:4', text: 'x'.repeat(10_000) }).success).toBe(true);
    expect(noteBody.safeParse({ key: '68:4', text: 'x'.repeat(10_001) }).success).toBe(false);
  });

  it('counts characters, not UTF-16 units, so an emoji is one', () => {
    expect(noteBody.safeParse({ key: '68:4', text: '😀'.repeat(10_000) }).success).toBe(true);
    expect(noteBody.safeParse({ key: '68:4', text: '😀'.repeat(10_001) }).success).toBe(false);
    expect(noteBody.safeParse({ key: '68:4', text: '😀'.repeat(5) }).success).toBe(false);
  });
});

describe('activityBody', () => {
  const ok = (body: unknown) => activityBody.safeParse(body).success;

  it('takes whole seconds up to the cap', () => {
    for (const seconds of [1, 30, ACTIVITY_SECONDS_MAX]) expect(ok({ seconds, ranges: ['18:1'] })).toBe(true);
    for (const seconds of [0, -5, 1.5, '30', null, ACTIVITY_SECONDS_MAX + 1])
      expect(ok({ seconds, ranges: ['18:1'] })).toBe(false);
  });

  it('takes a few ranges, each inside one real surah', () => {
    const ranges = (n: number) => Array.from({ length: n }, () => '18:1-10');
    expect(ok({ seconds: 30, ranges: ranges(ACTIVITY_RANGES_MAX) })).toBe(true);
    expect(ok({ seconds: 30, ranges: ranges(ACTIVITY_RANGES_MAX + 1) })).toBe(false);
    expect(ok({ seconds: 30 })).toBe(false);
    for (const bad of ['115:1', '18:111', '18:100-111', '18:10-1', '18:1-19:2', '18:1-18:10', 'x'])
      expect(ok({ seconds: 30, ranges: ['18:1', bad] })).toBe(false);
    expect(ok({ seconds: 30, ranges: [] })).toBe(false);
  });
});

describe('positionBody', () => {
  it('needs a real surah and an ayah inside it', () => {
    expect(positionBody.safeParse({ surah: 68, ayah: 52 }).success).toBe(true);
    for (const body of [
      { surah: 68, ayah: 53 },
      { surah: 0, ayah: 1 },
      { surah: 115, ayah: 1 },
      { surah: 1, ayah: 0 },
      { surah: 1.5, ayah: 1 },
      { surah: '1', ayah: 1 },
      { surah: 1 },
    ]) {
      expect(positionBody.safeParse(body).success).toBe(false);
    }
  });
});

describe('goal body from the browser', () => {
  it('accepts the three kinds', () => {
    for (const body of [
      { kind: 'surah' },
      { kind: 'juz' },
      { kind: 'months', months: 1 },
      { kind: 'months', months: 24 },
    ])
      expect(goalBody.safeParse(body).success).toBe(true);
  });

  it('refuses a month count outside 1 to 24 or not whole, and unknown kinds', () => {
    for (const body of [
      { kind: 'months', months: 0 },
      { kind: 'months', months: 1.5 },
      { kind: 'months', months: 25 },
      { kind: 'months' },
      { kind: 'own' },
    ])
      expect(goalBody.safeParse(body).success).toBe(false);
  });
});
