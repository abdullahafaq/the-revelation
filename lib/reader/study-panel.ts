import type { SheetTab } from './sheet-data.ts';

/** Viewport width (px) from which the verse sheet docks non-modally beside the reader. */
export const DESKTOP_DOCK_MIN = 1024;

export type StudyPanelView =
  | { kind: 'story' }
  | { kind: 'verse-story'; index: number }
  | { kind: 'info' }
  /** `toNote`: arrived from a #note-N link ("Write about this ayah"), so bring the note box into view. */
  | { kind: 'verse'; ayah: number; tab: SheetTab; toNote?: boolean };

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
