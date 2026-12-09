'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
 * it's in the middle of the view (the board's `upVis`) until it's closed.
 */
export function useStopCard({ current, upNext }: { current: number | null; upNext: boolean }): StopCardState {
  const [pinned, setPinned] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [upClosed, setUpClosed] = useState(false);
  const linger = useRef(0);

  // Closing the up-next card lasts until the current stop next leaves the middle of the view.
  useEffect(() => {
    if (!upNext) setUpClosed(false);
  }, [upNext]);
  useEffect(() => () => window.clearTimeout(linger.current), []);

  const open = pinned ?? hovered ?? (upNext && !upClosed ? current : null);

  const keep = useCallback(() => window.clearTimeout(linger.current), []);
  const hover = useCallback((id: number | null) => {
    window.clearTimeout(linger.current);
    if (id !== null) {
      setHovered(id);
      return;
    }
    linger.current = window.setTimeout(() => {
      // A card holding keyboard focus stays until focus leaves it.
      if (document.activeElement?.closest('[data-card]')) return;
      setHovered(null);
    }, HOVER_LINGER_MS);
  }, []);
  const close = useCallback(() => {
    window.clearTimeout(linger.current);
    setPinned(null);
    setHovered(null);
    setUpClosed(true);
  }, []);
  const toggle = useCallback(
    (id: number) => {
      if (pinned === id) return close();
      setPinned(id);
      setHovered(null);
    },
    [pinned, close],
  );
  const follow = useCallback((id: number) => {
    setPinned((p) => (p === null ? p : id));
  }, []);

  return useMemo(
    () => ({ open, pinned, toggle, hover, keep, follow, close }),
    [open, pinned, toggle, hover, keep, follow, close],
  );
}
