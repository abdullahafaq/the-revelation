import type { JuzRead } from '../progress/use-juz-read.ts';
import type { JourneyMode } from './layout-types.ts';

/** A juz card's own "Mark as read": `pressed` is null until the reader's record has loaded. */
export interface StopMark {
  pressed: boolean | null;
  onToggle: () => void;
}

/** The button for the open stop; only the juz road has one, and its stop id is the juz number. */
export function stopMark(mode: JourneyMode, open: number | null, juz: JuzRead): StopMark | undefined {
  if (mode !== 'juz' || open === null) return undefined;
  return {
    pressed: juz.read === null ? null : juz.read[open] !== undefined,
    onToggle: () => juz.toggle(open),
  };
}
