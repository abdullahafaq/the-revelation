import { describe, expect, it } from 'vitest';
import { withJuzRead } from './juz-read.ts';

const at = '2026-12-10T00:00:00.000Z';

describe('withJuzRead', () => {
  it('adds a juz without touching the others', () => {
    expect(withJuzRead({ 2: 'earlier' }, 5, true, at)).toEqual({ 2: 'earlier', 5: at });
  });

  it('removes a juz', () => {
    expect(withJuzRead({ 2: 'earlier', 5: at }, 5, false, at)).toEqual({ 2: 'earlier' });
  });

  it('returns a new record and leaves the old one alone', () => {
    const before = { 2: 'earlier' };
    const after = withJuzRead(before, 5, true, at);
    expect(after).not.toBe(before);
    expect(before).toEqual({ 2: 'earlier' });
  });
});
