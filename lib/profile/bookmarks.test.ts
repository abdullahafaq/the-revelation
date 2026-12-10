import { describe, expect, it } from 'vitest';
import {
  bookmarkGroups,
  focusAfterRemove,
  newestFirst,
  pagesToFetch,
  verseClamp,
  withKeyAt,
} from './bookmarks.ts';

describe('bookmarkGroups', () => {
  it('groups by surah in first-seen order, keeping store order inside a surah', () => {
    expect(bookmarkGroups(['2:5', '68:4', '2:1', '2:255-257', '68:1'])).toEqual([
      { surah: 2, keys: ['2:5', '2:1', '2:255-257'] },
      { surah: 68, keys: ['68:4', '68:1'] },
    ]);
  });

  it('leaves out a key that is not a verse', () => {
    expect(bookmarkGroups(['nope', '1:1', '200:1'])).toEqual([{ surah: 1, keys: ['1:1'] }]);
  });

  it('is empty for no bookmarks', () => {
    expect(bookmarkGroups([])).toEqual([]);
  });
});

describe('newestFirst', () => {
  it("turns the stores' oldest-first list round, so the latest bookmark and its surah come first", () => {
    const keys = newestFirst(['2:255', '68:4', '2:286']);
    expect(keys).toEqual(['2:286', '68:4', '2:255']);
    expect(bookmarkGroups(keys).map((group) => group.surah)).toEqual([2, 68]);
    expect(bookmarkGroups(keys)[0]?.keys).toEqual(['2:286', '2:255']);
  });

  it('leaves the list it was given alone', () => {
    const keys = ['1:1', '1:2'];
    newestFirst(keys);
    expect(keys).toEqual(['1:1', '1:2']);
  });
});

describe('pagesToFetch', () => {
  it('asks once for two keys on the same page', () => {
    expect(pagesToFetch(['2:5', '2:40'], new Set())).toEqual(['/api/verses/2/1']);
  });

  it('keeps first-seen order and reads a range from its first ayah', () => {
    expect(pagesToFetch(['2:51', '68:4', '2:255-257', '2:3'], new Set())).toEqual([
      '/api/verses/2/2',
      '/api/verses/68/1',
      '/api/verses/2/6',
      '/api/verses/2/1',
    ]);
  });

  it('skips pages already fetched and keys that are not verses', () => {
    expect(pagesToFetch(['2:5', '68:4', 'nope'], new Set(['/api/verses/2/1']))).toEqual(['/api/verses/68/1']);
  });
});

describe('focusAfterRemove', () => {
  const order = ['2:5', '2:1', '68:4'];

  it('moves to the next bookmark', () => {
    expect(focusAfterRemove(order, '2:5')).toBe('2:1');
  });

  it('moves to the one before when the last goes', () => {
    expect(focusAfterRemove(order, '68:4')).toBe('2:1');
  });

  it('is null when the list empties or the key is not there', () => {
    expect(focusAfterRemove(['2:5'], '2:5')).toBeNull();
    expect(focusAfterRemove(order, '9:9')).toBeNull();
  });
});

describe('withKeyAt', () => {
  it('puts a key back where it was', () => {
    expect(withKeyAt(['a', 'c'], 'b', 1)).toEqual(['a', 'b', 'c']);
  });

  it('puts it at the end when the list got shorter', () => {
    expect(withKeyAt(['a'], 'b', 4)).toEqual(['a', 'b']);
  });

  it('never adds a key twice', () => {
    expect(withKeyAt(['a', 'b'], 'b', 0)).toEqual(['a', 'b']);
  });
});

describe('verseClamp', () => {
  const text = (n: number) => 'x'.repeat(n);

  it('clamps only text past the limit for each width', () => {
    expect(verseClamp(text(62), text(100))).toEqual({
      arabicWide: false,
      arabicNarrow: true,
      translationWide: true,
      translationNarrow: false,
    });
  });

  it('leaves short text whole', () => {
    expect(verseClamp(text(10), text(10))).toEqual({
      arabicWide: false,
      arabicNarrow: false,
      translationWide: false,
      translationNarrow: false,
    });
  });
});
