import { describe, expect, it } from 'vitest';
import { resolveShortLink } from './short-links.ts';

describe('resolveShortLink', () => {
  it('redirects verse shortcuts /surah:ayah and /surah/ayah', () => {
    expect(resolveShortLink('/2:255')).toBe('/quran/2#ayah-255');
    expect(resolveShortLink('/2/255')).toBe('/quran/2#ayah-255');
    expect(resolveShortLink('/18:10')).toBe('/quran/18#ayah-10');
    expect(resolveShortLink('/1:8')).toBeNull(); // Al-Fatihah has 7 ayahs
    expect(resolveShortLink('/115:1')).toBeNull();
  });

  it('redirects surah name aliases with or without al- prefix', () => {
    expect(resolveShortLink('/kahf')).toBe('/quran/18');
    expect(resolveShortLink('/al-kahf')).toBe('/quran/18');
    expect(resolveShortLink('/mulk')).toBe('/quran/67');
    expect(resolveShortLink('/yaseen')).toBe('/quran/36');
    expect(resolveShortLink('/an-nas')).toBe('/quran/114');
    expect(resolveShortLink('/unknown-slug')).toBeNull();
  });

  it('redirects /juz/<n> to the first ayah of that juz and /page/<n> to the mushaf', () => {
    expect(resolveShortLink('/juz/1')).toBe('/quran/1#ayah-1');
    expect(resolveShortLink('/juz/30')).toBe('/quran/78#ayah-1');
    expect(resolveShortLink('/juz/31')).toBeNull();
    expect(resolveShortLink('/page/602')).toBe('/recite/mushaf?page=602');
    expect(resolveShortLink('/page/605')).toBeNull();
  });

  it('never shadows real routes, hidden routes, API routes, or static files', () => {
    for (const real of [
      '/',
      '/today',
      '/quran',
      '/quran/18',
      '/story',
      '/journey',
      '/explore',
      '/feelings',
      '/duas',
      '/they-ask',
      '/across',
      '/questions',
      '/recite',
      '/recite/mushaf',
      '/profile',
      '/search',
      '/sources',
      '/privacy',
      '/api/verses/1/1',
      '/cached/today/all',
      '/favicon.ico',
      '/llms.txt',
      '/images/scenes/hira.webp',
    ]) {
      expect(resolveShortLink(real)).toBeNull();
    }
  });
});
