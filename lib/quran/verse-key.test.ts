import { describe, expect, it } from 'vitest';
import { parseVerseKey, verseKeyProblem } from './verse-key.ts';

describe('parseVerseKey', () => {
  it('reads a single ayah', () => {
    expect(parseVerseKey('68:4')).toEqual({ surah: 68, from: 4, to: 4 });
  });

  it('reads a range', () => {
    expect(parseVerseKey('96:1-5')).toEqual({ surah: 96, from: 1, to: 5 });
  });

  it.each(['', '68', '68:', '0:1', '115:1', '68:0', '68:5-3', '68:1–5', ' 68:1', '68:1-'])(
    'rejects %j',
    (key) => {
      expect(parseVerseKey(key)).toBeNull();
    },
  );
});

describe('verseKeyProblem', () => {
  const counts = new Map([[112, 4]]);

  it('accepts a key inside the surah', () => {
    expect(verseKeyProblem('112:1-4', counts)).toBeNull();
  });

  it('flags a range past the last ayah when counts are known', () => {
    expect(verseKeyProblem('112:1-5', counts)).toMatch(/past the end/);
  });

  it('checks only the shape without counts', () => {
    expect(verseKeyProblem('112:1-5')).toBeNull();
    expect(verseKeyProblem('nope')).toMatch(/not a verse key/);
  });
});
