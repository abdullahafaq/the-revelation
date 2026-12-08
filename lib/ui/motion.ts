'use client';

import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react';

// One switch for every moving thing on the landing page (WCAG 2.2.2: pause, stop, hide). The
// hero's pause button sets it; CSS reads `html[data-motion-paused]`, components read the hook.
let paused = false;
const pauseListeners = new Set<() => void>();

function subscribePause(listener: () => void) {
  pauseListeners.add(listener);
  return () => {
    pauseListeners.delete(listener);
  };
}

export function setMotionPaused(value: boolean): void {
  paused = value;
  document.documentElement.toggleAttribute('data-motion-paused', value);
  for (const listener of pauseListeners) listener();
}

export function useMotionPaused(): boolean {
  return useSyncExternalStore(
    subscribePause,
    () => paused,
    () => false,
  );
}

const REDUCED = '(prefers-reduced-motion: reduce)';

function subscribeReduced(listener: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

/** True while the element is on screen (any part of it). */
function useOnScreen(ref: RefObject<Element | null>): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      setVisible(entries.some((entry) => entry.isIntersecting));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return visible;
}

/**
 * A counter that goes up every `ms` while `ref` is on screen and motion is allowed, for the
 * bento's demo cards. It stays at 0 under reduced motion, so each card shows its first state.
 */
export function useTicker(ms: number, ref: RefObject<Element | null>): number {
  const [tick, setTick] = useState(0);
  const visible = useOnScreen(ref);
  const stopped = useMotionPaused();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!visible || stopped || reduced) return;
    const id = window.setInterval(() => setTick((t) => t + 1), ms);
    return () => window.clearInterval(id);
  }, [visible, stopped, reduced, ms]);
  return tick;
}
