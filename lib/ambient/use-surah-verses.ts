'use client';

import { useCallback, useRef, useState } from 'react';
import { fetchWithRetry } from '../async/fetch-retry.ts';
import type { Verse, VersePage } from '../qf/types.ts';

interface Book {
  verses: readonly Verse[];
  /** The next page to ask for, or null once the whole surah is in. */
  next: number | null;
  failed: boolean;
}

const EMPTY: Book = { verses: [], next: 1, failed: false };

function isVersePage(value: unknown): value is VersePage {
  return typeof value === 'object' && value !== null && Array.isArray((value as VersePage).verses);
}

/**
 * The words of whichever surah ambient is on, from our /api/verses route, a page of 50 ayahs at a
 * time and only as far as asked. Unlike the reader's useVersePages the surah may change under it.
 * `withPage` runs beside each page, so a chosen translation arrives with its ayahs (D-086).
 */
export function useSurahVerses(surah: number, withPage: (page: number) => Promise<void>) {
  const alongside = useRef(withPage);
  alongside.current = withPage;
  const books = useRef(new Map<number, Book>());
  const inflight = useRef(new Map<number, Promise<boolean>>());
  const [, redraw] = useState({});

  const loadNext = useCallback((n: number): Promise<boolean> => {
    const running = inflight.current.get(n);
    if (running) return running;
    const book = books.current.get(n) ?? EMPTY;
    const page = book.next;
    if (page === null) return Promise.resolve(false);
    const write = (next: Book) => {
      books.current.set(n, next);
      redraw({});
    };
    if (book.failed) write({ ...book, failed: false });
    const request = Promise.all([fetchWithRetry(`/api/verses/${n}/${page}`), alongside.current(page)])
      .then(async ([response]) => {
        if (!response.ok) throw new Error(`verses ${response.status}`);
        const data: unknown = await response.json();
        if (!isVersePage(data)) throw new Error('verses: unexpected response');
        write({ verses: [...book.verses, ...data.verses], next: data.nextPage, failed: false });
        return true;
      })
      .catch(() => {
        write({ ...book, failed: true });
        return false;
      })
      .finally(() => {
        inflight.current.delete(n);
      });
    inflight.current.set(n, request);
    return request;
  }, []);

  /** Loads pages in order until `ayah` is in; resolves false if it couldn't be reached. */
  const ensureLoaded = useCallback(
    async (ayah: number): Promise<boolean> => {
      for (;;) {
        const book = books.current.get(surah) ?? EMPTY;
        if (book.verses.length >= ayah) return true;
        if (book.next === null || !(await loadNext(surah))) return false;
      }
    },
    [surah, loadNext],
  );

  const book = books.current.get(surah) ?? EMPTY;
  return { verses: book.verses, failed: book.failed, ensureLoaded };
}
