'use client';

import { useCallback, useEffect, useState } from 'react';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { Note } from '@/lib/progress/types';
import { withoutNote } from './journal';

export type JournalState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; notes: Note[]; readSurahs: Record<number, string> };

/** The reader's notes from the current store (this device's, or Quran ID's once signed in), and a way to delete one. */
export function useJournal() {
  const store = useProgress();
  const [state, setState] = useState<JournalState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // A new store or a retry starts again from loading; `attempt` is read only to re-run the effect.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the dependency is the trigger.
  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    Promise.all([store.getAllNotes(), store.getReadSurahs()]).then(
      ([notes, readSurahs]) => {
        if (current) setState({ status: 'ready', notes, readSurahs });
      },
      () => {
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [store, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  /** Resolves to whether it went; on failure the note stays. */
  const remove = useCallback(
    async (key: string): Promise<boolean> => {
      try {
        await store.deleteNote(key);
      } catch {
        return false;
      }
      setState((now) => (now.status === 'ready' ? { ...now, notes: withoutNote(now.notes, key) } : now));
      return true;
    },
    [store],
  );

  return { state, retry, remove };
}
