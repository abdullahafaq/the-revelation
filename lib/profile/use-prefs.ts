'use client';

import { useCallback, useEffect, useState } from 'react';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { ReaderPrefs } from '@/lib/progress/types';

export type PrefsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; prefs: ReaderPrefs };

/**
 * The reader's settings from the same store, and through the same `setPrefs`, as the reader's Aa
 * panel, so a change in either shows in the other.
 */
export function usePrefs() {
  const store = useProgress();
  const [state, setState] = useState<PrefsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // A new store (signing in or out, deleting this device's data) or a retry reads them again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is the trigger.
  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    store.getPrefs().then(
      (prefs) => {
        if (current) setState({ status: 'ready', prefs });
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

  // Shown at once, then whatever the store kept (sizes held to their limits).
  const update = useCallback(
    (patch: Partial<ReaderPrefs>) => {
      setState((now) =>
        now.status === 'ready' ? { status: 'ready', prefs: { ...now.prefs, ...patch } } : now,
      );
      void store.setPrefs(patch).then(
        (prefs) => setState({ status: 'ready', prefs }),
        () => undefined,
      );
    },
    [store],
  );

  return { state, retry, update };
}
