'use client';

import { type RefObject, useEffect, useRef } from 'react';
import type { QuranIdStore } from '../progress/quran-id-store.ts';
import { MODAL_OPEN } from '../ui/modal.ts';
import { createReadingTracker, isInReadingArea, type ReadingTracker } from './reading-activity.ts';

/** Below the nav and the reader bar, above the player: what the reader can actually read. */
const READING_AREA = '-140px 0px -96px 0px';
/** Fine steps, so an ayah many screens tall still reports when it fills half the area. */
const THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20);
const LOOK_MS = 1000;
const SEND_MS = 30_000;
const INPUTS = ['scroll', 'pointerdown', 'keydown'] as const;

interface Options {
  container: RefObject<HTMLElement | null>;
  /** Names the rendered rows, as for `useCurrentVerse`: new rows are observed when it changes. */
  rows: string;
  surah: number;
  /** The signed-in store; null signed out, when nothing is counted or sent. */
  store: QuranIdStore | null;
  playing: boolean;
}

/**
 * Credits the ayahs read here, and the time, to the reader's Quran.com account (D-163). It keeps no
 * React state, so it never re-renders the reader, and it never reports a failure.
 */
export function useReadingActivity({ container, rows, surah, store, playing }: Options): void {
  const tracker = useRef<ReadingTracker | null>(null);
  const isPlaying = useRef(playing);
  isPlaying.current = playing;
  // Set in render, so a cleanup can tell leaving the surah (send) from signing out (drop).
  const currentStore = useRef(store);
  currentStore.current = store;

  useEffect(() => {
    if (!store) return;
    const visit = createReadingTracker(performance.now());
    tracker.current = visit;
    const look = () => {
      const visible = document.visibilityState === 'visible';
      visit.look(performance.now(), {
        open: visible && document.querySelector(MODAL_OPEN) === null,
        playing: isPlaying.current,
      });
    };
    const send = () => {
      look();
      const batch = visit.take();
      if (batch) void store.addReading({ surah, ...batch });
    };
    const onInput = () => visit.input(performance.now());
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') return send();
      // Coming back to the tab is something the reader did.
      onInput();
      look();
    };

    look();
    const looking = window.setInterval(look, LOOK_MS);
    const sending = window.setInterval(send, SEND_MS);
    for (const type of INPUTS) window.addEventListener(type, onInput, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', send);
    return () => {
      window.clearInterval(looking);
      window.clearInterval(sending);
      for (const type of INPUTS) window.removeEventListener(type, onInput);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', send);
      tracker.current = null;
      if (currentStore.current === store) send();
    };
  }, [store, surah]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `rows` changes when the rendered rows are replaced, `store` and `surah` when the tracker is; the effect re-queries the rows for it.
  useEffect(() => {
    const visit = tracker.current;
    const root = container.current;
    if (!visit || !root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const now = performance.now();
        for (const entry of entries) {
          const ayah = Number((entry.target as HTMLElement).dataset.ayah);
          const area = entry.rootBounds?.height ?? 0;
          if (
            entry.isIntersecting &&
            isInReadingArea(entry.intersectionRatio, entry.intersectionRect.height, area)
          )
            visit.enter(ayah, now);
          else visit.leave(ayah, now);
        }
      },
      { rootMargin: READING_AREA, threshold: THRESHOLDS },
    );
    for (const row of root.querySelectorAll('[data-ayah]')) observer.observe(row);
    return () => observer.disconnect();
  }, [container, rows, store, surah]);
}
