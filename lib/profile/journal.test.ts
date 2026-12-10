import { describe, expect, it } from 'vitest';
import { journalEntries, journalSurahs, withoutNote } from './journal.ts';

const note = (key: string, updatedAt: string) => ({ key, text: 'x', updatedAt });

const notes = [
  note('2:255-257', '2026-12-01T10:00:00.000Z'),
  note('68:4', '2026-12-03T10:00:00.000Z'),
  note('2:10', '2026-12-02T10:00:00.000Z'),
  note('nope', '2026-12-09T10:00:00.000Z'),
];

describe('journalEntries', () => {
  it('lists every note with a verse, newest first', () => {
    expect(journalEntries(notes, 'all').map((n) => n.key)).toEqual(['68:4', '2:10', '2:255-257']);
  });

  it('keeps a range under the surah it starts in', () => {
    expect(journalEntries(notes, 2).map((n) => n.key)).toEqual(['2:10', '2:255-257']);
  });

  it('is empty for a surah with no notes', () => {
    expect(journalEntries(notes, 9)).toEqual([]);
  });

  it('breaks a tie by surah and ayah order', () => {
    const at = '2026-12-03T10:00:00.000Z';
    expect(
      journalEntries([note('3:9', at), note('3:5', at), note('2:200', at)], 'all').map((n) => n.key),
    ).toEqual(['2:200', '3:5', '3:9']);
  });

  it('does not change the notes it is given', () => {
    const before = notes.map((n) => n.key);
    journalEntries(notes, 'all');
    expect(notes.map((n) => n.key)).toEqual(before);
  });
});

describe('journalSurahs', () => {
  it('lists each surah with a note once, ascending', () => {
    expect(journalSurahs(notes)).toEqual([2, 68]);
  });
});

describe('withoutNote', () => {
  it('drops the note with that key only', () => {
    expect(withoutNote(notes, '68:4').map((n) => n.key)).toEqual(['2:255-257', '2:10', 'nope']);
  });
});
