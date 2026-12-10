import { describe, expect, it } from 'vitest';
import { duaFromHash } from './hash.ts';

const ids = new Set(['adam', 'nuh-ark']);

describe('duaFromHash', () => {
  it('finds a listed id', () => {
    expect(duaFromHash('#adam', ids)).toBe('adam');
    expect(duaFromHash('#nuh-ark', ids)).toBe('nuh-ark');
  });

  it('is null for no fragment, an empty one or one that is not a dua', () => {
    expect(duaFromHash('', ids)).toBeNull();
    expect(duaFromHash('#', ids)).toBeNull();
    expect(duaFromHash('#nope', ids)).toBeNull();
    expect(duaFromHash('adam', ids)).toBeNull();
  });

  it('is null for a fragment that is not valid percent-encoding', () => {
    expect(duaFromHash('#%E0%A4%A', ids)).toBeNull();
  });
});
