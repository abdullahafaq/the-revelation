'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useProgress } from '../progress/ProgressProvider.tsx';
import type { ProgressStore } from '../progress/types.ts';
import { withBookmark } from '../reader/bookmarks.ts';

export interface SavedKeys {
  /** False until the store's bookmarks have been read; "Save" waits for it. */
  loaded: boolean;
  has(key: string): boolean;
  /** Sends the state the reader wants (never a toggle), and shows it at once. */
  set(key: string, on: boolean): void;
}

/**
 * The reader's bookmarks, read once the first dua is open (`enabled`) and again if the store
 * changes (sign-in, sign-out). Works on this device and on the Quran ID account alike, because it
 * only talks to the progress store.
 */
export function useSavedKeys(enabled: boolean): SavedKeys {
  const store = useProgress();
  const [keys, setKeys] = useState<ReadonlySet<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  // Which store the list in `keys` belongs to, and a count that moves with every store change, so a
  // load or write answered for an old store never lands in the new one's list.
  const loadedFrom = useRef<ProgressStore | null>(null);
  const generation = useRef(0);
  // Only a key's latest tap may settle or undo it.
  const turns = useRef(new Map<string, number>());

  useEffect(() => {
    if (!enabled || loadedFrom.current === store) return;
    loadedFrom.current = store;
    generation.current += 1;
    const gen = generation.current;
    setLoaded(false);
    void store
      .getBookmarks()
      .catch((): string[] => [])
      .then((saved) => {
        if (generation.current !== gen) return;
        setKeys(new Set(saved));
        setLoaded(true);
      });
  }, [enabled, store]);

  const set = useCallback(
    (key: string, on: boolean) => {
      const turn = (turns.current.get(key) ?? 0) + 1;
      turns.current.set(key, turn);
      const gen = generation.current;
      const ours = () => turns.current.get(key) === turn && generation.current === gen;
      setKeys((current) => withBookmark(current, key, on));
      store.setBookmark(key, on).then(
        (now) => {
          if (ours()) setKeys((current) => withBookmark(current, key, now));
        },
        () => {
          if (ours()) setKeys((current) => withBookmark(current, key, !on));
        },
      );
    },
    [store],
  );

  const has = useCallback((key: string) => keys.has(key), [keys]);
  return { loaded, has, set };
}
