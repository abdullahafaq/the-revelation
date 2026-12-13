'use client';

import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { computeAutoScrollTarget, computePillGeometry, type PillGeometry } from './tracking.ts';

const MANUAL_SCROLL_PAUSE_MS = 4000;
/** Where the active line rests, as a share of the viewport height from the top. */
const FOLLOW_ANCHOR = 0.38;
/** Below this many pixels off target the view stays still, so words on one line don't nudge it. */
const FOLLOW_SLACK_PX = 24;
const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

/**
 * Measures the word being recited for the gliding highlight, and keeps its line in view. A hand scroll
 * pauses the following for 4 seconds; a new ayah always brings the view back.
 */
export function useFollow(
  listRef: RefObject<HTMLElement | null>,
  ayah: number | null,
  word: number | null,
  ready: boolean,
) {
  const [pill, setPill] = useState<(PillGeometry & { visible: boolean }) | null>(null);
  const pausedUntil = useRef(0);

  useEffect(() => {
    const pause = () => {
      pausedUntil.current = Date.now() + MANUAL_SCROLL_PAUSE_MS;
    };
    const onKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) pause();
    };
    window.addEventListener('wheel', pause, { passive: true });
    window.addEventListener('touchmove', pause, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', pause);
      window.removeEventListener('touchmove', pause);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // A layout effect declared before the follow below, so the pause is lifted by the time that one measures.
  useLayoutEffect(() => {
    if (ayah !== null) pausedUntil.current = 0;
  }, [ayah]);

  const measure = useCallback(
    (follow: boolean) => {
      const list = listRef.current;
      const el =
        list && ayah !== null && word !== null
          ? list.querySelector<HTMLElement>(`[data-ayah="${ayah}"] [data-word="${word}"]`)
          : null;
      if (!list || !el) {
        setPill((prev) => (prev?.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const rect = el.getBoundingClientRect();
      const next = computePillGeometry(rect, list.getBoundingClientRect(), 6, 2);
      // Measured after every render, so an unchanged pill must keep its identity or this would loop.
      setPill((prev) =>
        prev?.visible &&
        prev.x === next.x &&
        prev.y === next.y &&
        prev.width === next.width &&
        prev.height === next.height
          ? prev
          : { ...next, visible: true },
      );
      if (!follow || Date.now() < pausedUntil.current) return;
      const target = computeAutoScrollTarget(
        rect.top + window.scrollY,
        rect.height,
        window.innerHeight,
        FOLLOW_ANCHOR,
        Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      );
      if (Math.abs(target - window.scrollY) < FOLLOW_SLACK_PX) return;
      // The browser's own smooth scroll retargets cleanly when the next word arrives mid-glide.
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: target, behavior: reduced ? 'instant' : 'smooth' });
    },
    [listRef, ayah, word],
  );

  // Follows only when the reciter moves on, so a hand scroll is never pulled back by an unrelated render.
  useLayoutEffect(() => {
    if (ready) measure(true);
  }, [measure, ready]);

  // Any render can still move the words (a translation appears, the hiding changes), so the highlight
  // alone is measured again after each one.
  useLayoutEffect(() => {
    if (ready) measure(false);
  });

  // Size changes and wrapping on resize move the words without a render here.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(() => measure(false));
    observer.observe(list);
    return () => observer.disconnect();
  }, [listRef, measure]);

  return pill;
}
