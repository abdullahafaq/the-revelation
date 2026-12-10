import { describe, expect, it } from 'vitest';
import { HIDDEN_PAGES, hiddenPath, isHiddenPath } from './hidden-pages.ts';

describe('isHiddenPath', () => {
  it('blocks every direct request to a hidden route', () => {
    for (const path of [
      '/cached',
      '/cached/',
      '/cached/quran/all',
      '/cached/quran/all/',
      '/cached/quran/x',
      '/cached/today/all',
      '/cached/feelings/all',
      '/cached/journey/all',
      '/cached/x',
    ]) {
      expect(isHiddenPath(path)).toBe(true);
    }
  });

  it('leaves the public pages and reader paths alone', () => {
    for (const path of ['/quran', '/today', '/quran/1', '/cachedx', '/api/verses/2/1']) {
      expect(isHiddenPath(path)).toBe(false);
    }
  });

  it('maps the journey page to its hidden route', () => {
    expect(hiddenPath('journey')).toBe('/cached/journey/all');
  });

  it('maps the story page to its hidden route', () => {
    expect(hiddenPath('story')).toBe('/cached/story/all');
  });

  it('hides every page under the root', () => {
    for (const page of Object.keys(HIDDEN_PAGES) as (keyof typeof HIDDEN_PAGES)[]) {
      expect(isHiddenPath(hiddenPath(page))).toBe(true);
    }
  });
});
