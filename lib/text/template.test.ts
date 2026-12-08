import { describe, expect, it } from 'vitest';
import { fill } from './template.ts';

describe('fill', () => {
  it('replaces every placeholder it has a value for', () => {
    expect(fill('{a} and {b} and {a}', { a: 1, b: 'x' })).toBe('1 and x and 1');
  });

  it('leaves unknown placeholders and plain text alone', () => {
    expect(fill('{a} {missing}', { a: 'y' })).toBe('y {missing}');
    expect(fill('no braces')).toBe('no braces');
  });
});
