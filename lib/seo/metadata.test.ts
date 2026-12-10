import { describe, expect, it } from 'vitest';
import { getSite } from '../content/site.ts';
import { pageMetadata, parseKeywords, surahMetaDescription, surahMetaTitle } from './metadata.ts';

describe('pageMetadata', () => {
  const siteName = getSite().name;

  it('sets title, description, canonical and full OpenGraph fields including siteName, type and locale', () => {
    expect(
      pageMetadata({
        title: 'Al-Alaq · Surah 96',
        description: 'Makkan surah, revealed 1st.',
        path: '/quran/96',
      }),
    ).toEqual({
      title: 'Al-Alaq · Surah 96',
      description: 'Makkan surah, revealed 1st.',
      alternates: { canonical: '/quran/96' },
      openGraph: {
        siteName,
        type: 'website',
        locale: 'en',
        title: 'Al-Alaq · Surah 96',
        description: 'Makkan surah, revealed 1st.',
        url: '/quran/96',
      },
    });
  });

  it('supports omitting title on landing while keeping og:title, and optional robots', () => {
    expect(
      pageMetadata({
        ogTitle: siteName,
        description: 'Every surah has a story.',
        path: '/',
      }),
    ).toEqual({
      description: 'Every surah has a story.',
      alternates: { canonical: '/' },
      openGraph: {
        siteName,
        type: 'website',
        locale: 'en',
        title: siteName,
        description: 'Every surah has a story.',
        url: '/',
      },
    });

    expect(
      pageMetadata({
        title: 'Profile',
        description: 'Your reading progress.',
        path: '/profile',
        robots: { index: false, follow: false },
      }).robots,
    ).toEqual({ index: false, follow: false });
  });
});

describe('parseKeywords', () => {
  it('splits, trims and drops empty entries', () => {
    expect(parseKeywords('Quran, revelation order,  surah stories , ')).toEqual([
      'Quran',
      'revelation order',
      'surah stories',
    ]);
  });
});

describe('surahMetaTitle', () => {
  it('formats surah name and number from template', () => {
    expect(surahMetaTitle('Al-Alaq', 96, '{name} · Surah {n}')).toBe('Al-Alaq · Surah 96');
  });
});

describe('surahMetaDescription', () => {
  const copy = {
    eraMakkan: 'Makkan',
    eraMadani: 'Madani',
    withLine: '{era} surah, revealed {ordinal}. {line}',
    withoutLine: '{era} surah, revealed {ordinal}.',
  };

  it('includes revelation place, order and story line', () => {
    expect(
      surahMetaDescription(
        { place: 'makkah', revealed: 1, line: 'The first revelation, in Cave Hira, ~610.' },
        copy,
      ),
    ).toBe('Makkan surah, revealed 1st. The first revelation, in Cave Hira, ~610.');
  });

  it('falls back cleanly when a surah has no story line', () => {
    expect(surahMetaDescription({ place: 'madinah', revealed: 87, line: null }, copy)).toBe(
      'Madani surah, revealed 87th.',
    );
  });
});
