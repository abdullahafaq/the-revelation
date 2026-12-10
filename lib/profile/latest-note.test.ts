import { describe, expect, it } from 'vitest';
import { latestNote } from './latest-note.ts';

const note = (key: string, updatedAt: string) => ({ key, text: 'x', updatedAt });

describe('latestNote', () => {
  it('is null with no notes', () => {
    expect(latestNote([])).toBeNull();
  });

  it('is the most recently updated, with its surah and first ayah', () => {
    const found = latestNote([
      note('2:255', '2026-12-01T10:00:00.000Z'),
      note('68:4', '2026-12-03T10:00:00.000Z'),
      note('1:1', '2026-12-02T10:00:00.000Z'),
    ]);
    expect(found).toMatchObject({ surah: 68, ayah: 4 });
    expect(found?.note.key).toBe('68:4');
  });

  it('breaks a tie with the later verse', () => {
    const at = '2026-12-03T10:00:00.000Z';
    expect(latestNote([note('3:5', at), note('3:9', at), note('2:200', at)])?.note.key).toBe('3:9');
  });

  it('skips a note whose key is not a verse', () => {
    expect(
      latestNote([note('nope', '2026-12-09T00:00:00.000Z'), note('1:2', '2026-12-01T00:00:00.000Z')])?.note
        .key,
    ).toBe('1:2');
  });
});
