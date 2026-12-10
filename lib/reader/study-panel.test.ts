import { describe, expect, it } from 'vitest';
import {
  applyFollowAyah,
  type FollowBaseline,
  followTargetAyah,
  isDockedPanel,
  isHighlightedWord,
  isVerseView,
  openVerseTab,
  resolveFollowUpdate,
  stepVerse,
  tapWordInReader,
} from './study-panel.ts';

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

  it('Follow along picks playing ayah over scrolled ayah, and returns null when off', () => {
    expect(followTargetAyah({ followAlong: false, playingAyah: 3, currentAyah: 5 })).toBeNull();
    expect(followTargetAyah({ followAlong: true, playingAyah: 3, currentAyah: 5 })).toEqual({
      ayah: 3,
      immediate: true,
    });
    expect(followTargetAyah({ followAlong: true, playingAyah: null, currentAyah: 5 })).toEqual({
      ayah: 5,
      immediate: false,
    });
    expect(followTargetAyah({ followAlong: true, playingAyah: null, currentAyah: null })).toBeNull();
  });

  it('applyFollowAyah updates only an open verse panel to a different ayah', () => {
    const open = { open: true, view: { kind: 'verse' as const, ayah: 4, tab: 'tafsir' as const } };
    expect(applyFollowAyah(open, 7)).toEqual({
      open: true,
      view: { kind: 'verse', ayah: 7, tab: 'tafsir' },
    });
    expect(applyFollowAyah(open, 4)).toBe(open);
    expect(applyFollowAyah(open, null)).toBe(open);

    const closed = { open: false, view: open.view };
    expect(applyFollowAyah(closed, 7)).toBe(closed);

    const story = { open: true, view: { kind: 'story' as const } };
    expect(applyFollowAyah(story, 7)).toBe(story);
  });

  it('tapping a word switches an open docked panel to Words and leaves a closed panel closed', () => {
    const dockedOpen = { open: true, view: { kind: 'verse' as const, ayah: 2, tab: 'tafsir' as const } };
    expect(tapWordInReader(dockedOpen, 4, 3, true)).toEqual({
      open: true,
      view: { kind: 'verse', ayah: 4, tab: 'words', focusWord: 3 },
    });

    const closed = { open: false, view: null };
    expect(tapWordInReader(closed, 4, 3, false)).toBe(closed);
  });

  it('highlights only the matching word position', () => {
    expect(isHighlightedWord(3, 3)).toBe(true);
    expect(isHighlightedWord(2, 3)).toBe(false);
    expect(isHighlightedWord(3, null)).toBe(false);
  });

  it('Follow along respects manual picks until the followed ayah changes, and jumps when toggled on', () => {
    // Open on 8 while current scrolled ayah is 6 (manual pick records baseline = 6) -> stays on 8.
    let state = openVerseTab(8, 'tafsir');
    let baseline: FollowBaseline = 6;
    const atSix = followTargetAyah({ followAlong: true, playingAyah: null, currentAyah: 6 });
    expect(resolveFollowUpdate(atSix, baseline)).toBeNull();
    expect(state.view).toEqual({ kind: 'verse', ayah: 8, tab: 'tafsir' });

    // Scroll so current becomes 7 -> moves to 7 and updates baseline to 7.
    const atSeven = followTargetAyah({ followAlong: true, playingAyah: null, currentAyah: 7 });
    const moveToSeven = resolveFollowUpdate(atSeven, baseline);
    expect(moveToSeven).toEqual({ ayah: 7, immediate: false });
    baseline = moveToSeven?.ayah ?? baseline;
    state = applyFollowAyah(state, moveToSeven?.ayah ?? null);
    expect(state.view).toEqual({ kind: 'verse', ayah: 7, tab: 'tafsir' });

    // Previous/Next steps to 8 (manual pick records baseline = 7) -> stays on 8 while current is still 7.
    const nextView = state.view?.kind === 'verse' ? stepVerse(state.view, 1, 286) : null;
    state = { open: true, view: nextView };
    baseline = 7;
    expect(resolveFollowUpdate(atSeven, baseline)).toBeNull();
    expect(state.view).toEqual({ kind: 'verse', ayah: 8, tab: 'tafsir' });

    // Toggling Follow along on sets baseline = 'jump' -> jumps immediately to current (7).
    baseline = 'jump';
    const jump = resolveFollowUpdate(atSeven, baseline);
    expect(jump).toEqual({ ayah: 7, immediate: true });
    state = applyFollowAyah(state, jump?.ayah ?? null);
    expect(state.view).toEqual({ kind: 'verse', ayah: 7, tab: 'tafsir' });
  });
});
