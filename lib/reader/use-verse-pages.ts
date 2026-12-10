'use client';

import { useCallback, useRef, useState } from 'react';
import { fetchWithRetry } from '../async/fetch-retry.ts';
import type { Verse, VersePage } from '../qf/types.ts';

export type PagesStatus = 'idle' | 'loading' | 'error' | 'done';

function isVersePage(value: unknown): value is VersePage {
  return typeof value === 'object' && value !== null && Array.isArray((value as VersePage).verses);
}

/**
 * The surah's verses: the server-rendered first page, then the rest 50 at a time from our
 * route (/api/verses), in order. One request at a time, retried once quietly; a failure after that
 * stops loading until the reader's Try again. `withPage` runs beside each page's request and must
 * succeed too before the page is shown: the reader uses it to bring a chosen translation's text
 * for the same ayahs, so a surah never shows two translations at once (D-086).
 */
export function useVersePages(
  surah: number,
  firstPage: VersePage,
  withPage?: (page: number) => Promise<void>,
) {
  const alongside = useRef(withPage);
  alongside.current = withPage;
  const [verses, setVerses] = useState<Verse[]>(firstPage.verses);
  const [status, setStatus] = useState<PagesStatus>(firstPage.nextPage === null ? 'done' : 'idle');
  const next = useRef<number | null>(firstPage.nextPage);
  const loadedThrough = useRef(firstPage.verses.at(-1)?.number ?? 0);
  const inflight = useRef<Promise<boolean> | null>(null);

  /** Loads the next page; resolves false when nothing more could be loaded. */
  const loadNext = useCallback((): Promise<boolean> => {
    if (inflight.current) return inflight.current;
    const page = next.current;
    if (page === null) return Promise.resolve(false);
    setStatus('loading');
    const request = Promise.all([fetchWithRetry(`/api/verses/${surah}/${page}`), alongside.current?.(page)])
      .then(async ([response]) => {
        if (!response.ok) throw new Error(`verses ${response.status}`);
        const data: unknown = await response.json();
        if (!isVersePage(data)) throw new Error('verses: unexpected response');
        next.current = data.nextPage;
        loadedThrough.current = data.verses.at(-1)?.number ?? loadedThrough.current;
        setVerses((current) => [...current, ...data.verses]);
        setStatus(data.nextPage === null ? 'done' : 'idle');
        return true;
      })
      .catch(() => {
        setStatus('error');
        return false;
      })
      .finally(() => {
        inflight.current = null;
      });
    inflight.current = request;
    return request;
  }, [surah]);

  /** Loads pages in order until `ayah` is in; resolves false if it couldn't be reached. */
  const ensureLoaded = useCallback(
    async (ayah: number): Promise<boolean> => {
      // Checked after each page rather than counted up front: a scroll-triggered load may land
      // in between and already bring the ayah in.
      while (loadedThrough.current < ayah && next.current !== null) {
        if (!(await loadNext())) return false;
      }
      return loadedThrough.current >= ayah;
    },
    [loadNext],
  );

  return { verses, status, loadNext, ensureLoaded };
}
