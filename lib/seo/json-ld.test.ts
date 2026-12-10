import { describe, expect, it } from 'vitest';
import { breadcrumbJsonLd, landingJsonLd, safeJsonLd, surahArticleJsonLd } from './json-ld.ts';

describe('safeJsonLd', () => {
  it('escapes < so script tags cannot be broken out of', () => {
    expect(safeJsonLd({ text: '</script><script>' })).toBe('{"text":"\\u003c/script>\\u003cscript>"}');
  });
});

describe('landingJsonLd', () => {
  it('builds WebSite and Organization with logo at /icon-512.png', () => {
    const [website, org] = landingJsonLd({
      name: 'The Revelation',
      url: 'https://quranrevelation.org',
      description: 'The Quran, as it unfolded.',
    });
    expect(website).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'The Revelation',
      url: 'https://quranrevelation.org/',
      description: 'The Quran, as it unfolded.',
      inLanguage: 'en',
    });
    expect(org).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'The Revelation',
      url: 'https://quranrevelation.org/',
      logo: 'https://quranrevelation.org/icon-512.png',
    });
  });
});

describe('surahArticleJsonLd', () => {
  it('builds Article about the surah names without Quran text', () => {
    const article = surahArticleJsonLd({
      siteName: 'The Revelation',
      siteUrl: 'https://quranrevelation.org',
      path: '/quran/96',
      headline: 'Al-Alaq · Surah 96',
      description: 'Makkan surah, revealed 1st. The first revelation, in Cave Hira, ~610.',
      name: 'Al-Alaq',
      nameArabic: 'العلق',
      meaning: 'The Clot',
    });
    expect(article['@type']).toBe('Article');
    expect(article.headline).toBe('Al-Alaq · Surah 96');
    expect(article.about).toEqual({
      '@type': 'Thing',
      name: 'Al-Alaq',
      alternateName: ['العلق', 'The Clot'],
    });
    expect(article.isPartOf).toEqual({
      '@type': 'WebSite',
      name: 'The Revelation',
      url: 'https://quranrevelation.org/',
    });
    expect(article.inLanguage).toBe('en');
  });
});

describe('breadcrumbJsonLd', () => {
  it('numbers items from 1 with absolute URLs', () => {
    const crumbs = breadcrumbJsonLd('https://quranrevelation.org', [
      { name: 'Home', path: '/' },
      { name: 'Quran', path: '/quran' },
      { name: 'Al-Alaq', path: '/quran/96' },
    ]);
    expect(crumbs['@type']).toBe('BreadcrumbList');
    expect(crumbs.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://quranrevelation.org/' },
      { '@type': 'ListItem', position: 2, name: 'Quran', item: 'https://quranrevelation.org/quran' },
      { '@type': 'ListItem', position: 3, name: 'Al-Alaq', item: 'https://quranrevelation.org/quran/96' },
    ]);
  });
});
