import { describe, expect, it } from 'vitest';
import { parsePageParam, parsePractiseParams, practiseHref, practiseTab, resumeAyah } from './range.ts';

const count = (n: number) => (n === 67 ? 30 : n === 112 ? 4 : undefined);

describe('parsePractiseParams', () => {
  it('reads a passage', () => {
    expect(parsePractiseParams({ surah: '67', from: '3', to: '9' }, count)).toEqual([
      { surah: 67, fromAyah: 3, toAyah: 9 },
    ]);
  });

  it('runs to the end of the surah without `to`, as the verse menu links do', () => {
    expect(parsePractiseParams({ surah: '67', from: '3' }, count)).toEqual([
      { surah: 67, fromAyah: 3, toAyah: 30 },
    ]);
  });

  it('clamps ayahs to the surah and puts them in order', () => {
    expect(parsePractiseParams({ surah: '112', from: '3', to: '99' }, count)).toEqual([
      { surah: 112, fromAyah: 3, toAyah: 4 },
    ]);
    expect(parsePractiseParams({ surah: '112', from: '4', to: '2' }, count)).toEqual([
      { surah: 112, fromAyah: 4, toAyah: 4 },
    ]);
  });

  it('is null without a real surah', () => {
    for (const surah of [undefined, '0', '115', 'x', '-1']) {
      expect(parsePractiseParams({ surah }, count)).toBeNull();
    }
  });
});

describe('links', () => {
  it('sends an old Practise link to the same passage on its own page', () => {
    expect(practiseHref({ mode: 'practise', surah: '67', from: '3', to: '9' })).toBe(
      '/recite/practise?surah=67&from=3&to=9',
    );
    expect(practiseHref({ mode: 'practise', surah: '//evil', from: '3' })).toBe('/recite/practise');
    expect(practiseHref({ mode: 'practise' })).toBe('/recite/practise');
  });

  it('reads a mushaf page', () => {
    expect(parsePageParam({ page: '562' }, 604)).toBe(562);
    expect(parsePageParam({ page: '605' }, 604)).toBeNull();
  });
});

describe('resumeAyah', () => {
  const passage = { surah: 67, fromAyah: 2, toAyah: 9 };

  it('starts at the furthest ayah begun in this part, ignoring other surahs', () => {
    expect(resumeAyah(passage, new Set(['67:2', '67:5', '68:7', '67:12'] as const))).toBe(5);
    expect(resumeAyah(passage, new Set())).toBe(2);
  });
});

describe('practiseTab', () => {
  it('opens the tab asked for, Recite for an older link with a passage, and Home otherwise', () => {
    expect(practiseTab({ tab: 'learn', surah: '67' })).toBe('learn');
    expect(practiseTab({ surah: '67', from: '3' })).toBe('recite');
    expect(practiseTab({ page: '604' })).toBe('recite');
    expect(practiseTab({ tab: 'nonsense' })).toBe('home');
  });
});
