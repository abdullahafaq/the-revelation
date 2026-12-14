import { describe, expect, it } from 'vitest';
import { buildSitemapEntries } from './sitemap.ts';

describe('buildSitemapEntries', () => {
  const date = new Date('2026-12-10T00:00:00.000Z');
  const entries = buildSitemapEntries({
    siteUrl: 'https://quranrevelation.org/',
    feelingSlugs: ['anxious', 'grateful'],
    lastModified: date,
  });
  const urls = entries.map((e) => e.url);

  it('includes landing, main sections, all 114 surahs, journey, feelings, sources and privacy', () => {
    expect(urls).toContain('https://quranrevelation.org/');
    expect(urls).toContain('https://quranrevelation.org/today');
    expect(urls).toContain('https://quranrevelation.org/quran');
    expect(urls).toContain('https://quranrevelation.org/quran/1');
    expect(urls).toContain('https://quranrevelation.org/quran/114');
    expect(urls).toContain('https://quranrevelation.org/journey');
    expect(urls).toContain('https://quranrevelation.org/explore');
    expect(urls).toContain('https://quranrevelation.org/ambient');
    expect(urls).toContain('https://quranrevelation.org/story');
    expect(urls).toContain('https://quranrevelation.org/feelings');
    expect(urls).toContain('https://quranrevelation.org/feelings/anxious');
    expect(urls).toContain('https://quranrevelation.org/feelings/grateful');
    expect(urls).toContain('https://quranrevelation.org/duas');
    expect(urls).toContain('https://quranrevelation.org/they-ask');
    expect(urls).toContain('https://quranrevelation.org/across');
    expect(urls).toContain('https://quranrevelation.org/questions');
    expect(urls).toContain('https://quranrevelation.org/recite');
    expect(urls).toContain('https://quranrevelation.org/recite/mushaf');
    expect(urls).toContain('https://quranrevelation.org/recite/practise');
    expect(urls).toContain('https://quranrevelation.org/sources');
    expect(urls).toContain('https://quranrevelation.org/privacy');
    // 1 landing + today + quran + 114 surahs + journey + explore + ambient + story + feelings + 2 feeling + duas + they-ask + across + questions + 3 recite + features + sources + privacy = 134
    expect(entries).toHaveLength(134);
    expect(entries.every((e) => e.lastModified === date)).toBe(true);
  });

  it('lists no address with a query: those pages name another one as canonical', () => {
    expect(urls.some((url) => url.includes('?'))).toBe(false);
  });

  it('excludes /profile, /search, /callback, /styleguide, /welcome and /api', () => {
    for (const excluded of ['/profile', '/search', '/callback', '/styleguide', '/welcome', '/api']) {
      expect(urls.some((url) => url.includes(excluded))).toBe(false);
    }
  });
});
