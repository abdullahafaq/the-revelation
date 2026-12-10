'use client';

import { useCallback, useEffect, useState } from 'react';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { newestFirst, withKeyAt } from './bookmarks';

export type BookmarksState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; keys: string[] };

/** The reader's bookmarks from the current store (this device's, or Quran ID's once signed in), and a way to remove one. */
export function useBookmarks() {
  const store = useProgress();
  const [state, setState] = useState<BookmarksState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // A new store or a retry starts again from loading; `attempt` is read only to re-run the effect.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the dependency is the trigger.
  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    store.getBookmarks().then(
      (keys) => {
        if (current) setState({ status: 'ready', keys: newestFirst(keys) });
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

  /**
   * Takes the card away at once and resolves to whether the store let it go; if not, the card comes
   * back where it was.
   */
  const remove = useCallback(
    async (key: string): Promise<boolean> => {
      const index = state.status === 'ready' ? state.keys.indexOf(key) : -1;
      setState((now) => (now.status === 'ready' ? { ...now, keys: now.keys.filter((k) => k !== key) } : now));
      let gone = false;
      try {
        gone = !(await store.setBookmark(key, false));
      } catch {
        gone = false;
      }
      if (!gone) {
        setState((now) => (now.status === 'ready' ? { ...now, keys: withKeyAt(now.keys, key, index) } : now));
      }
      return gone;
    },
    [store, state],
  );

  return { state, retry, remove };
}
