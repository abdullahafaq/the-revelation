import { describe, expect, it } from 'vitest';
import { fitsQuranId, NOTE_MAX, NOTE_MIN, noteLength } from './note-limits.ts';

describe('noteLength', () => {
  it('counts characters after trimming, so an emoji is one', () => {
    expect(noteLength('  abc \n')).toBe(3);
    expect(noteLength('😀😀')).toBe(2);
  });
});

describe('fitsQuranId', () => {
  it('keeps a note from the minimum to the maximum length, inclusive', () => {
    expect(fitsQuranId('a'.repeat(NOTE_MIN - 1))).toBe(false);
    expect(fitsQuranId('a'.repeat(NOTE_MIN))).toBe(true);
    expect(fitsQuranId('a'.repeat(NOTE_MAX))).toBe(true);
    expect(fitsQuranId('a'.repeat(NOTE_MAX + 1))).toBe(false);
  });

  it('measures the trimmed text', () => {
    expect(fitsQuranId(`   ${'a'.repeat(NOTE_MIN - 1)}   `)).toBe(false);
    expect(fitsQuranId(`  ${'😀'.repeat(NOTE_MAX)}  `)).toBe(true);
  });
});
