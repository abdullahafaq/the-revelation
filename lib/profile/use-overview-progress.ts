'use client';

import { useCallback, useEffect, useState } from 'react';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { Note } from '@/lib/progress/types';

export type OverviewProgress =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      readSurahs: Record<number, string>;
      readJuz: Record<number, string>;
      notes: Note[];
    };

/** What the Overview shows, from the current store (this device's, or Quran ID's once signed in). */
export function useOverviewProgress(): { progress: OverviewProgress; retry: () => void } {
  const store = useProgress();
  const [progress, setProgress] = useState<OverviewProgress>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // A new store or a retry starts again from loading; `attempt` is read only to re-run the effect.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the dependency is the trigger.
  useEffect(() => {
    let current = true;
    setProgress({ status: 'loading' });
    Promise.all([store.getReadSurahs(), store.getReadJuz(), store.getAllNotes()]).then(
      ([readSurahs, readJuz, notes]) => {
        if (current) setProgress({ status: 'ready', readSurahs, readJuz, notes });
      },
      () => {
        if (current) setProgress({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [store, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { progress, retry };
}
