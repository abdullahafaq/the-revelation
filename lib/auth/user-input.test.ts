import { describe, expect, it } from 'vitest';
import { noteBody, positionBody, singleVerseKey, verseKey } from './user-input.ts';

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
