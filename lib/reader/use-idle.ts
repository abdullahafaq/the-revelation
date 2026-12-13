'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AMBIENT_IDLE_MS } from './ambient.ts';

/** Whether the controls are tucked away: after a few quiet seconds, unless something holds them up. */
export function useIdle(held: boolean) {
  const [idle, setIdle] = useState(false);
  const timer = useRef(0);
  const heldRef = useRef(held);
  heldRef.current = held;

  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(timer.current);
    if (!heldRef.current) timer.current = window.setTimeout(() => setIdle(true), AMBIENT_IDLE_MS);
  }, []);
  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    setIdle(true);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of `held` starts or stops the countdown.
  useEffect(() => {
    wake();
    return () => window.clearTimeout(timer.current);
  }, [held, wake]);

  return { idle, wake, hide };
}
