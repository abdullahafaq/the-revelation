'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  dequeue,
  EMPTY_UP_NEXT,
  enqueue,
  moveInQueue,
  type PlayOrder,
  queueSet,
  type UpNext,
} from './up-next.ts';
import { type AmbientSaved, type Heard, readAmbientSaved, writeAmbientSaved } from './up-next-store.ts';

export type UpNextControls = ReturnType<typeof useUpNext>;

function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The listener's queue, autoplay and last place in ambient, kept on this device (D-168). */
export function useUpNext() {
  const [saved, setSaved] = useState<AmbientSaved>({ upNext: EMPTY_UP_NEXT, heard: null });
  // False until the device has been read, so a page can wait before it says "Continue".
  const [ready, setReady] = useState(false);
  const latest = useRef(saved);

  useEffect(() => {
    latest.current = readAmbientSaved(deviceStorage());
    setSaved(latest.current);
    setReady(true);
  }, []);

  const change = useCallback((next: AmbientSaved) => {
    latest.current = next;
    setSaved(next);
    writeAmbientSaved(deviceStorage(), next);
  }, []);
  const setUpNext = useCallback(
    (patch: Partial<UpNext>) => change({ ...latest.current, upNext: { ...latest.current.upNext, ...patch } }),
    [change],
  );
  const queue = useCallback(
    (edit: (queue: readonly number[]) => readonly number[]) =>
      setUpNext({ queue: edit(latest.current.upNext.queue) }),
    [setUpNext],
  );

  const actions = useMemo(
    () => ({
      add: (surah: number) => queue((q) => enqueue(q, surah)),
      remove: (surah: number) => queue((q) => dequeue(q, surah)),
      move: (surah: number, dir: 1 | -1) => queue((q) => moveInQueue(q, surah, dir)),
      startSet: (set: readonly number[]) => queue((q) => queueSet(q, set)),
      clear: () => setUpNext({ queue: [] }),
      setAutoplay: (autoplay: boolean) => setUpNext({ autoplay }),
      setOrder: (order: PlayOrder) => setUpNext({ order }),
      remember: (heard: Heard) => change({ ...latest.current, heard }),
    }),
    [queue, setUpNext, change],
  );

  return useMemo(
    () => ({ ready, state: saved.upNext, heard: saved.heard, ...actions }),
    [ready, saved, actions],
  );
}
