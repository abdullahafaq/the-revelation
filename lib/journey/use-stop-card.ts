'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { CARD_CLOSED, openCard, stopCardReducer } from './stop-card.ts';

// A hover card lingers this long after the pointer leaves, so it can be reached (the board's 200 ms).
const HOVER_LINGER_MS = 200;

export interface StopCardState {
  /** The stop whose card shows, if any: a pinned card, else a hovered one, else the up-next one. */
  open: number | null;
  /** A click, Enter or Space pinned this card. */
  pinned: number | null;
  /** Click, Enter or Space on a stop: pin its card, or close it when it's already pinned. */
  toggle(id: number): void;
  /** The pointer is over a stop (or its card, to keep it); null starts the linger before it closes. */
  hover(id: number | null): void;
  /** Keep the hover card while the pointer is on it. */
  keep(): void;
  /** Move a pinned card to the stop that took focus. */
  follow(id: number): void;
  close(): void;
}

/**
 * Which stop's card shows (owner answer 4): click, Enter or Space opens one, Escape closes it,
 * hover only previews and never moves focus, and the current stop's card shows by itself while
 * it's in the middle of the view (the board's `upVis`) until it's closed. The rule itself is the
 * pure `stopCardReducer`; this hook adds the hover linger and the event plumbing.
 */
export function useStopCard({ current, upNext }: { current: number | null; upNext: boolean }): StopCardState {
  const [state, dispatch] = useReducer(stopCardReducer, CARD_CLOSED);
  const linger = useRef(0);
  const where = useRef({ current, upNext });
  useEffect(() => {
    where.current = { current, upNext };
  });

  // Closing the up-next card lasts until the current stop next leaves the middle of the view.
  useEffect(() => {
    if (!upNext) dispatch({ type: 'upLeft' });
  }, [upNext]);
  useEffect(() => () => window.clearTimeout(linger.current), []);

  const keep = useCallback(() => window.clearTimeout(linger.current), []);
  const hover = useCallback((id: number | null) => {
    window.clearTimeout(linger.current);
    if (id !== null) {
      dispatch({ type: 'hover', id });
      return;
    }
    linger.current = window.setTimeout(() => {
      // A card holding keyboard focus stays until focus leaves it.
      if (document.activeElement?.closest('[data-card]')) return;
      dispatch({ type: 'hover', id: null });
    }, HOVER_LINGER_MS);
  }, []);
  const close = useCallback(() => {
    window.clearTimeout(linger.current);
    dispatch({ type: 'close', ...where.current });
  }, []);
  const toggle = useCallback((id: number) => dispatch({ type: 'toggle', id, ...where.current }), []);
  const follow = useCallback((id: number) => dispatch({ type: 'follow', id }), []);

  const open = openCard(state, { current, upNext });
  const { pinned } = state;
  return useMemo(
    () => ({ open, pinned, toggle, hover, keep, follow, close }),
    [open, pinned, toggle, hover, keep, follow, close],
  );
}
