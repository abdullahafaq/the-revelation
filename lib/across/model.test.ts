import { describe, expect, it } from 'vitest';
import { MAKKAH_PERCENT } from '../reader/revelation-timeline.ts';
import {
  bucketThemeByEra,
  buildSurahTimelineMap,
  computeCallsInsight,
  parseAcrossTab,
  sparklinePaths,
} from './model.ts';

describe('parseAcrossTab', () => {
  it('defaults to calls and accepts themes and openings', () => {
    expect(parseAcrossTab(undefined)).toBe('calls');
    expect(parseAcrossTab('other')).toBe('calls');
    expect(parseAcrossTab('themes')).toBe('themes');
    expect(parseAcrossTab('openings')).toBe('openings');
  });
});

describe('buildSurahTimelineMap', () => {
  it('places Makkan surahs before Hijrah and Madinan surahs after Hijrah in revelation order', () => {
    const map = buildSurahTimelineMap([
      {
        number: 96,
        nameSimple: 'Al-Alaq',
        nameArabic: 'العلق',
        place: 'makkah',
        revelationOrder: 1,
        chapterId: 1,
      },
      {
        number: 18,
        nameSimple: 'Al-Kahf',
        nameArabic: 'الكهف',
        place: 'makkah',
        revelationOrder: 69,
        chapterId: 5,
      },
      {
        number: 2,
        nameSimple: 'Al-Baqarah',
        nameArabic: 'البقرة',
        place: 'madinah',
        revelationOrder: 87,
        chapterId: 7,
      },
      {
        number: 110,
        nameSimple: 'An-Nasr',
        nameArabic: 'النصر',
        place: 'madinah',
        revelationOrder: 114,
        chapterId: 9,
      },
    ]);
    const s96 = map.get(96);
    const s18 = map.get(18);
    const s2 = map.get(2);
    const s110 = map.get(110);
    expect(s96?.percent ?? 0).toBeLessThan(s18?.percent ?? 0);
    expect(s18?.percent ?? 0).toBeLessThan(MAKKAH_PERCENT);
    expect(s2?.percent ?? 0).toBeGreaterThan(MAKKAH_PERCENT);
    expect(s2?.percent ?? 0).toBeLessThan(s110?.percent ?? 0);
  });
});

describe('computeCallsInsight', () => {
  it('tallies mankind and believers across Makkah and Madinah', () => {
    const map = new Map<number, { place: 'makkah' | 'madinah' }>([
      [10, { place: 'makkah' }],
      [2, { place: 'madinah' }],
    ]);
    const insight = computeCallsInsight(
      [
        { id: 'mankind', keys: ['10:23', '10:57', '2:21'] },
        { id: 'believers', keys: ['2:104', '2:153'] },
      ],
      map,
    );
    expect(insight).toEqual({
      mankindMakkah: 2,
      mankindMadinah: 1,
      believersMakkah: 0,
      believersMadinah: 2,
    });
  });
});

describe('bucketThemeByEra and sparklinePaths', () => {
  it('counts verses per chapter era and generates SVG paths', () => {
    const map = new Map<number, { chapterId: number }>([
      [96, { chapterId: 1 }],
      [18, { chapterId: 5 }],
      [2, { chapterId: 7 }],
    ]);
    const counts = bucketThemeByEra(['96:1', '18:10', '18:28', '2:153'], map, [1, 5, 7]);
    expect(counts).toEqual([1, 2, 1]);
    const svg = sparklinePaths(counts, 100, 40);
    expect(svg.points).toHaveLength(3);
    expect(svg.line).toMatch(/^M0 /);
    expect(svg.area).toContain('Z');
  });
});
