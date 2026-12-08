import { describe, expect, it } from 'vitest';
import { isExternalHref } from './links.ts';

describe('isExternalHref', () => {
  it('treats absolute http(s) links as external', () => {
    expect(isExternalHref('https://github.com/x')).toBe(true);
    expect(isExternalHref('HTTP://example.test')).toBe(true);
  });

  it('keeps site paths and anchors internal', () => {
    expect(isExternalHref('/quran')).toBe(false);
    expect(isExternalHref('#top')).toBe(false);
  });
});
