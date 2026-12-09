import { describe, expect, it } from 'vitest';
import { noteProblem } from './note-check.ts';
import { NOTE_MIN } from './note-limits.ts';

describe('noteProblem', () => {
  it('flags an empty or blank note', () => {
    expect(noteProblem('')).toBe('empty');
    expect(noteProblem('  \n ')).toBe('empty');
  });

  it('flags a note shorter than Quran ID accepts, after trimming', () => {
    expect(noteProblem('a'.repeat(NOTE_MIN - 1))).toBe('short');
    expect(noteProblem(`  ${'a'.repeat(NOTE_MIN - 1)}  `)).toBe('short');
  });

  it('accepts a note of the minimum length', () => {
    expect(noteProblem('a'.repeat(NOTE_MIN))).toBeNull();
  });
});
