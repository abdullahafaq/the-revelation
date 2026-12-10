'use client';

import { useCallback, useEffect, useState } from 'react';
import { withJuzRead } from './juz-read';
import { useProgress } from './ProgressProvider';

export interface JuzRead {
  /** Null until the store has answered. */
  read: Readonly<Record<number, string>> | null;
  /** Marks or unmarks a juz at once, and puts it back (calling `onFail`) when the store refuses. */
  toggle: (juz: number) => void;
}

/** The reader's own record of juz read, kept apart from the surahs they have read. */
export function useJuzRead(onFail: () => void): JuzRead {
  const store = useProgress();
  const [read, setRead] = useState<Readonly<Record<number, string>> | null>(null);

  useEffect(() => {
    let live = true;
    store
      .getReadJuz()
      .then((record) => {
        if (live) setRead(record);
      })
      .catch(() => {
        if (live) setRead({});
      });
    return () => {
      live = false;
    };
  }, [store]);

  const toggle = useCallback(
    (juz: number) => {
      if (read === null) return;
      const on = read[juz] === undefined;
      const apply = (value: boolean) =>
        setRead((now) => (now ? withJuzRead(now, juz, value, new Date().toISOString()) : now));
      apply(on);
      (on ? store.markJuzRead(juz) : store.unmarkJuzRead(juz)).catch(() => {
        apply(!on);
        onFail();
      });
    },
    [read, store, onFail],
  );

  return { read, toggle };
}
