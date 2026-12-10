'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAccount } from '../account/AccountProvider.tsx';
import { useProgress } from '../progress/ProgressProvider.tsx';
import type { ProgressStore } from '../progress/types.ts';
import { withBookmark } from '../reader/bookmarks.ts';

export interface SavedKeys {
  /** False until the current store's bookmarks have been read; "Save" waits for it. */
  loaded: boolean;
  has(key: string): boolean;
  /** Sends the state the reader wants (never a toggle), and shows it at once. */
  set(key: string, on: boolean): void;
}

/**
 * The reader's bookmarks, read once the first dua is open (`enabled`) and again if the store
 * changes (sign-in, sign-out). Works on this device and on the Quran ID account alike, because it
 * only talks to the progress store. Nothing is read, and so nothing can be saved, while the
 * account is still loading: a save made then would go to this device and be lost when the store
 * becomes the account's.
 */
export function useSavedKeys(enabled: boolean): SavedKeys {
  const store = useProgress();
  const { status } = useAccount();
  const ready = enabled && status !== 'loading';
  const [keys, setKeys] = useState<ReadonlySet<string>>(new Set());
  // The store `keys` was read from: "loaded" is only true for the store in use now, so a store
  // change never shows the old store's list with Save enabled.
  const [loadedFrom, setLoadedFrom] = useState<ProgressStore | null>(null);
  const startedFor = useRef<ProgressStore | null>(null);
  // Moves with every store change, so a load or write answered for an old store never lands in the new one's list.
  const generation = useRef(0);
  // Only a key's latest tap may settle or undo it.
  const turns = useRef(new Map<string, number>());

  useEffect(() => {
    if (!ready || startedFor.current === store) return;
    startedFor.current = store;
    generation.current += 1;
    const gen = generation.current;
    void store
      .getBookmarks()
      .catch((): string[] => [])
      .then((saved) => {
        if (generation.current !== gen) return;
        setKeys(new Set(saved));
        setLoadedFrom(store);
      });
  }, [ready, store]);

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

  const loaded = ready && loadedFrom === store;
  const has = useCallback((key: string) => keys.has(key), [keys]);
  return useMemo(() => ({ loaded, has, set }), [loaded, has, set]);
}
