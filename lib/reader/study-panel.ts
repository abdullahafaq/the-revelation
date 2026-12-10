import type { SheetTab } from './sheet-data.ts';

/** Viewport width (px) from which the verse sheet docks non-modally beside the reader. */
export const DESKTOP_DOCK_MIN = 1024;
/** Debounce for scroll-driven Follow along updates so tafsir requests don't fire on every tick. */
export const FOLLOW_DEBOUNCE_MS = 300;

export type StudyPanelView =
  | { kind: 'story' }
  | { kind: 'verse-story'; index: number }
  | { kind: 'info' }
  /** `toNote`: arrived from a #note-N link ("Write about this ayah"), so bring the note box into view. */
  | { kind: 'verse'; ayah: number; tab: SheetTab; toNote?: boolean; focusWord?: number };

export interface StudyPanelState {
  view: StudyPanelView | null;
  open: boolean;
}

export function isVerseView(view: StudyPanelView | null): view is Extract<StudyPanelView, { kind: 'verse' }> {
  return view?.kind === 'verse';
}

export function isDockedPanel(view: StudyPanelView | null, open: boolean, wide: boolean): boolean {
  return open && wide && isVerseView(view);
}

/** Opens or updates the verse panel in place without stacking or reopening. */
export function openVerseTab(ayah: number, tab: SheetTab): StudyPanelState {
  return { view: { kind: 'verse', ayah, tab }, open: true };
}

/** Steps the open verse view by one ayah within `[1, versesCount]`, or returns null at the bounds. */
export function stepVerse(
  view: Extract<StudyPanelView, { kind: 'verse' }>,
  dir: 1 | -1,
  versesCount: number,
): Extract<StudyPanelView, { kind: 'verse' }> | null {
  const next = view.ayah + dir;
  if (next < 1 || next > versesCount) return null;
  return { kind: 'verse', ayah: next, tab: view.tab };
}

export interface FollowInput {
  followAlong: boolean;
  /** Currently playing ayah when recitation is active, else null. */
  playingAyah: number | null;
  /** Ayah nearest the top of the reading area from IntersectionObserver, else null. */
  currentAyah: number | null;
}

/**
 * Picks which ayah Follow along should track: the currently playing ayah takes precedence over
 * the scrolled-to ayah, and audio updates apply immediately while scroll updates are debounced.
 */
export function followTargetAyah({
  followAlong,
  playingAyah,
  currentAyah,
}: FollowInput): { ayah: number; immediate: boolean } | null {
  if (!followAlong) return null;
  if (playingAyah !== null) return { ayah: playingAyah, immediate: true };
  if (currentAyah !== null) return { ayah: currentAyah, immediate: false };
  return null;
}

/** Moves an open verse panel to `targetAyah`, keeping its active tab. */
export function applyFollowAyah(state: StudyPanelState, targetAyah: number | null): StudyPanelState {
  if (!state.open || state.view?.kind !== 'verse' || targetAyah === null || state.view.ayah === targetAyah) {
    return state;
  }
  return { open: true, view: { kind: 'verse', ayah: targetAyah, tab: state.view.tab } };
}

/**
 * Tapping a word in the ayah text switches an already-open docked panel to that ayah's Words tab
 * with that word highlighted; when closed (or on mobile) it leaves the panel alone.
 */
export function tapWordInReader(
  state: StudyPanelState,
  ayah: number,
  position: number,
  docked: boolean,
): StudyPanelState {
  if (!docked) return state;
  return { open: true, view: { kind: 'verse', ayah, tab: 'words', focusWord: position } };
}

/** Whether a word card at `position` should be highlighted. */
export function isHighlightedWord(position: number, highlightedWord: number | null): boolean {
  return highlightedWord !== null && position === highlightedWord;
}
