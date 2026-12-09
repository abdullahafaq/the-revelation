'use client';

import { useEffect, useState } from 'react';
import { fetchWithRetry } from '../async/fetch-retry.ts';
import type { ReadingSession } from '../progress/types.ts';
import { snippetFrom, snippetUrl } from './snippet.ts';

export type SnippetState =
  | { status: 'idle' | 'loading' | 'failed'; text: null }
  | { status: 'ready'; text: string };

/**
 * The Continue card's quoted line, fetched in the browser from the verse page route (never stored
 * by us: it is Quran translation text). A failure only hides the line.
 */
export function useContinueSnippet(session: ReadingSession | null): SnippetState {
  const [state, setState] = useState<SnippetState>({ status: 'idle', text: null });
  const surah = session?.surah;
  const ayah = session?.ayah;

  useEffect(() => {
    if (surah === undefined || ayah === undefined) {
      setState({ status: 'idle', text: null });
      return;
    }
    const controller = new AbortController();
    setState({ status: 'loading', text: null });
    fetchWithRetry(snippetUrl(surah, ayah), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`verses ${response.status}`);
        const text = snippetFrom(await response.json(), ayah);
        setState(text === null ? { status: 'failed', text: null } : { status: 'ready', text });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'failed', text: null });
      });
    return () => controller.abort();
  }, [surah, ayah]);

  return state;
}
