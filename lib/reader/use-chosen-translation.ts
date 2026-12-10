'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchWithRetry } from '../async/fetch-retry.ts';
import type { TranslationPage } from '../qf/types.ts';
import { pageOfAyah } from '../quran/paging.ts';

/** default: the server's translation is the one chosen; ready: every shown ayah has the chosen text. */
export type ChosenTranslationStatus = 'default' | 'loading' | 'error' | 'ready';

/** The bismillah's English line is the translation of 1:1, as on the server (load-surah). */
const BISMILLAH_KEY = '1:1';

interface Options {
  surah: number;
  /** null while the default translation is chosen: then nothing is fetched. */
  translationId: number | null;
  /** The keys of the ayahs on the page, in order. */
  verseKeys: readonly string[];
  /** Whether the page shows the bismillah, whose line must follow the chosen translation too. */
  bismillah: boolean;
}

function isTranslationPage(value: unknown, id: number): value is TranslationPage {
  if (typeof value !== 'object' || value === null) return false;
  const page = value as TranslationPage;
  return page.translationId === id && typeof page.texts === 'object' && page.texts !== null;
}

/**
 * A translation other than the default, loaded in the browser from /api/translation one verse
 * page at a time (D-086). Its text is offered only once it covers every ayah on the page, so the
 * reader keeps the default text until then and never mixes two translations.
 */
export function useChosenTranslation({ surah, translationId, verseKeys, bismillah }: Options) {
  const [state, setState] = useState<{ id: number | null; texts: Record<string, string>; failed: boolean }>({
    id: translationId,
    texts: {},
    failed: false,
  });
  const [attempt, setAttempt] = useState(0);
  // Requests by "surah/page" for the current id; a switch starts a new map, so an old id's answer
  // can never land in the new one's texts.
  const requests = useRef<{ id: number | null; pages: Map<string, Promise<void>> }>({
    id: translationId,
    pages: new Map(),
  });

  if (state.id !== translationId) setState({ id: translationId, texts: {}, failed: false });

  const fetchPage = useCallback(
    (fromSurah: number, page: number): Promise<void> => {
      const id = translationId;
      if (id === null) return Promise.resolve();
      if (requests.current.id !== id) requests.current = { id, pages: new Map() };
      const mine = requests.current;
      const key = `${fromSurah}/${page}`;
      const known = mine.pages.get(key);
      if (known) return known;
      const request = fetchWithRetry(`/api/translation/${fromSurah}/${page}?id=${id}`)
        .then(async (response) => {
          if (!response.ok) throw new Error(`translation ${response.status}`);
          const data: unknown = await response.json();
          if (!isTranslationPage(data, id)) throw new Error('translation: unexpected response');
          setState((was) => (was.id === id ? { ...was, texts: { ...was.texts, ...data.texts } } : was));
        })
        .catch((error: unknown) => {
          // Forgotten, so the reader's Try again asks for it afresh.
          if (requests.current === mine) mine.pages.delete(key);
          throw error;
        });
      mine.pages.set(key, request);
      return request;
    },
    [translationId],
  );

  /** For useVersePages: the chosen text of the surah's page `page`, before that page is shown. */
  const loadPage = useCallback((page: number) => fetchPage(surah, page), [fetchPage, surah]);

  const wanted = useMemo(() => {
    const pages = new Set(verseKeys.map((key) => pageOfAyah(Number(key.split(':')[1]))));
    const list = [...pages].map((page) => [surah, page] as const);
    if (bismillah && surah !== 1) list.push([1, 1]);
    return list;
  }, [verseKeys, surah, bismillah]);

  // On a switch (and after Try again), fetch every page already on screen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is how Try again re-runs it.
  useEffect(() => {
    if (translationId === null) return;
    let live = true;
    Promise.all(wanted.map(([from, page]) => fetchPage(from, page))).catch(() => {
      if (live) setState((was) => (was.id === translationId ? { ...was, failed: true } : was));
    });
    return () => {
      live = false;
    };
  }, [translationId, wanted, fetchPage, attempt]);

  const covered =
    state.id === translationId &&
    verseKeys.every((key) => key in state.texts) &&
    (!bismillah || BISMILLAH_KEY in state.texts);

  const status: ChosenTranslationStatus =
    translationId === null ? 'default' : covered ? 'ready' : state.failed ? 'error' : 'loading';

  const retry = useCallback(() => {
    setState((was) => ({ ...was, failed: false }));
    setAttempt((n) => n + 1);
  }, []);

  return { status, texts: status === 'ready' ? state.texts : null, loadPage, retry };
}
