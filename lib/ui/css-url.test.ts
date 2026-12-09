import { describe, expect, it } from 'vitest';
import { cssUrl } from './css-url.ts';

describe('cssUrl', () => {
  it('reads the address out of a url() value, quoted or not', () => {
    expect(cssUrl(' url("data:image/svg+xml,%3Csvg%3E") ')).toBe('data:image/svg+xml,%3Csvg%3E');
    expect(cssUrl("url('/a.png')")).toBe('/a.png');
    expect(cssUrl('url(/b.png)')).toBe('/b.png');
  });

  it('returns null for anything else', () => {
    expect(cssUrl('')).toBeNull();
    expect(cssUrl('none')).toBeNull();
  });
});
