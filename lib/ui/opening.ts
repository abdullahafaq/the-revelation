'use client';

import { useSyncExternalStore } from 'react';

// The landing opening (decision 20 in the owner's notebook; Landing board): phase changes at
// these times. The nav appears with the thread of light (3), the title, pitch and button at 5; 9 is the
// resting state.
export const OPENING_STEPS = [
  { at: 60, phase: 1 },
  { at: 300, phase: 2 },
  { at: 900, phase: 3 },
  { at: 1300, phase: 4 },
  { at: 1600, phase: 5 },
  { at: 2500, phase: 9 },
] as const;

export const OPENING_DONE = 9;
/** The nav fades in early, before the word, so the way in is never held back. */
export const NAV_PHASE = 3;
/** The hero's id; the nav measures it to know when it has scrolled past. */
export const HERO_ID = 'landing-hero-section';
/** In localStorage: the opening plays once per device, and later visits start at rest. */
export const OPENED_KEY = 'rv-land-opened';

let phase = 0;
let skipHandler: (() => void) | undefined;
const listeners = new Set<() => void>();

export function setOpeningPhase(value: number): void {
  phase = value;
  for (const listener of listeners) listener();
}

/** The hero registers how to skip; the nav calls skipOpening before jumping down the page. */
export function onSkipOpening(handler: () => void): () => void {
  skipHandler = handler;
  return () => {
    if (skipHandler === handler) skipHandler = undefined;
  };
}

export function skipOpening(): void {
  skipHandler?.();
}

export function useOpeningPhase(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => phase,
    () => 0,
  );
}
