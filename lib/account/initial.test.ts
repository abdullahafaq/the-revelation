import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialsOf } from './initial.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('initialsOf', () => {
  it('takes the first letter of each word, up to two, uppercased (Main board)', () => {
    expect(initialsOf('sara')).toBe('S');
    expect(initialsOf('  amina ')).toBe('A');
    expect(initialsOf('abdul rahman')).toBe('AR');
    expect(initialsOf('Maria del Carmen')).toBe('MD');
  });

  it('keeps a letter and its combining mark together', () => {
    expect(initialsOf('émile')).toBe('É');
  });

  it('keeps a letter whose uppercase would be two letters', () => {
    expect(initialsOf('ßeta')).toBe('ß');
  });

  it('works for scripts without case', () => {
    expect(initialsOf('عبدالله')).toBe('ع');
    expect(initialsOf('明')).toBe('明');
  });

  it('keeps a whole emoji sequence', () => {
    expect(initialsOf('👩‍👩‍👧')).toBe('👩‍👩‍👧');
  });

  it('has none for no name', () => {
    expect(initialsOf(null)).toBeNull();
    expect(initialsOf('')).toBeNull();
    expect(initialsOf('   ')).toBeNull();
  });

  it('still works where Intl.Segmenter is missing', () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
    expect(initialsOf('sara noor')).toBe('SN');
  });
});
