import { describe, expect, it } from 'vitest';
import { noteBox } from './note-box.ts';

describe('noteBox', () => {
  it('shows the skeleton only before the first read settles', () => {
    expect(noteBox('loading', false)).toBe('skeleton');
    expect(noteBox('loading', true)).toBe('waiting');
  });

  it('takes typing only once the note has landed', () => {
    expect(noteBox('ready', true)).toBe('open');
    expect(noteBox('loading', true)).not.toBe('open');
    expect(noteBox('failed', true)).not.toBe('open');
  });

  it('locks the box when the read failed', () => {
    expect(noteBox('failed', true)).toBe('locked');
  });
});
