import { describe, expect, it } from 'vitest';
import { initialOf } from './initial.ts';

describe('initialOf', () => {
  it('takes the first letter, uppercased', () => {
    expect(initialOf('sara')).toBe('S');
    expect(initialOf('  amina ')).toBe('A');
  });

  it('keeps a letter and its combining mark together', () => {
    expect(initialOf('émile')).toBe('É');
  });

  it('keeps a letter whose uppercase would be two letters', () => {
    expect(initialOf('ßeta')).toBe('ß');
  });

  it('works for scripts without case', () => {
    expect(initialOf('عبدالله')).toBe('ع');
    expect(initialOf('明')).toBe('明');
  });

  it('keeps a whole emoji sequence', () => {
    expect(initialOf('👩‍👩‍👧 family')).toBe('👩‍👩‍👧');
  });

  it('has none for no name', () => {
    expect(initialOf(null)).toBeNull();
    expect(initialOf('')).toBeNull();
    expect(initialOf('   ')).toBeNull();
  });
});
