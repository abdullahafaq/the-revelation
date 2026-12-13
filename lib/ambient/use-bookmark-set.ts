'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProgressStore } from '../progress/types.ts';
import { mergeLoaded, withBookmark } from '../reader/bookmarks.ts';

/** The listener's bookmarks, on this device or their account, for a page without the reader. */
export function useBookmarkSet(store: ProgressStore) {
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  // Taps made while the list was still loading, which a late answer must not undo.
  const touched = useRef(new Map<string, boolean>());

  useEffect(() => {
    let live = true;
    touched.current = new Map();
    store.getBookmarks().then(
      (saved) => {
        if (live) setBookmarks(mergeLoaded(saved, touched.current));
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [store]);

  const toggle = useCallback(
    (key: string) => {
      const on = !bookmarks.has(key);
      touched.current.set(key, on);
      setBookmarks((was) => withBookmark(was, key, on));
      store.setBookmark(key, on).catch(() => {
        // Only the latest tap on this ayah may put it back.
        if (touched.current.get(key) !== on) return;
        touched.current.delete(key);
        setBookmarks((was) => withBookmark(was, key, !on));
      });
    },
    [bookmarks, store],
  );

  return { bookmarks, toggle };
}
