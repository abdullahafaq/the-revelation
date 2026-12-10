import { describe, expect, it } from 'vitest';
import index from '../../content/feelings/index.json' with { type: 'json' };
import { isFeelingPath } from './feeling-paths.ts';

describe('isFeelingPath', () => {
  const [slug = ''] = index;

  it('accepts a listed feeling, with or without a trailing slash', () => {
    expect(isFeelingPath(`/feelings/${slug}`)).toBe(true);
    expect(isFeelingPath(`/feelings/${slug}/`)).toBe(true);
  });

  it('rejects an unlisted slug, a deeper path and other roots', () => {
    for (const path of [
      '/feelings/made-up',
      `/feelings/${slug}/extra`,
      '/feelings',
      '/feelings/',
      `/quran/${slug}`,
      `/feelings/${slug.toUpperCase()}`,
    ]) {
      expect(isFeelingPath(path), path).toBe(false);
    }
  });
});
