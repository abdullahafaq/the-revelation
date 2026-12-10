import { describe, expect, it } from 'vitest';
import { isDockedPanel, isVerseView, openVerseTab, stepVerse } from './study-panel.ts';

describe('study-panel', () => {
  it('docks only when open, on desktop width, and showing a verse view', () => {
    expect(isDockedPanel({ kind: 'verse', ayah: 4, tab: 'tafsir' }, true, true)).toBe(true);
    expect(isDockedPanel({ kind: 'verse', ayah: 4, tab: 'tafsir' }, true, false)).toBe(false);
    expect(isDockedPanel({ kind: 'verse', ayah: 4, tab: 'tafsir' }, false, true)).toBe(false);
    expect(isDockedPanel({ kind: 'story' }, true, true)).toBe(false);
    expect(isDockedPanel({ kind: 'info' }, true, true)).toBe(false);
    expect(isDockedPanel({ kind: 'verse-story', index: 0 }, true, true)).toBe(false);
    expect(isDockedPanel(null, true, true)).toBe(false);
  });

  it('identifies verse views', () => {
    expect(isVerseView({ kind: 'verse', ayah: 1, tab: 'tafsir' })).toBe(true);
    expect(isVerseView({ kind: 'info' })).toBe(false);
    expect(isVerseView(null)).toBe(false);
  });

  it('opens or updates a verse tab in place', () => {
    expect(openVerseTab(5, 'lessons')).toEqual({
      open: true,
      view: { kind: 'verse', ayah: 5, tab: 'lessons' },
    });
  });

  it('steps within the surah bounds and stops at the ends', () => {
    expect(stepVerse({ kind: 'verse', ayah: 1, tab: 'tafsir' }, -1, 7)).toBeNull();
    expect(stepVerse({ kind: 'verse', ayah: 1, tab: 'tafsir' }, 1, 7)).toEqual({
      kind: 'verse',
      ayah: 2,
      tab: 'tafsir',
    });
    expect(stepVerse({ kind: 'verse', ayah: 7, tab: 'reflections' }, 1, 7)).toBeNull();
    expect(stepVerse({ kind: 'verse', ayah: 7, tab: 'reflections' }, -1, 7)).toEqual({
      kind: 'verse',
      ayah: 6,
      tab: 'reflections',
    });
  });
});
