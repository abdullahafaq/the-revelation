'use client';

import { useEffect, useState } from 'react';
import { fetchPageBounds } from './page-bounds.ts';
import { type Passage, passageBetween } from './passage.ts';
import type { PractiseSurah } from './practise-types.ts';

interface PagePassage {
  status: 'loading' | 'ready' | 'error';
  passage: Passage;
  retry(): void;
}

/** The ayahs on a run of mushaf pages, from Quran Foundation's page data. Null asks for nothing. */
export function usePagePassage(
  pages: { from: number; to: number } | null,
  surahs: readonly PractiseSurah[],
): PagePassage {
  const [found, setFound] = useState<{ key: string; status: 'ready' | 'error'; passage: Passage } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);
  const from = pages?.from ?? null;
  const to = pages?.to ?? null;
  const key = `${from}-${to}-${attempt}`;

  useEffect(() => {
    if (from === null || to === null) return;
    let live = true;
    // A short wait, so holding + through twenty pages asks for one page and not twenty.
    const timer = window.setTimeout(() => {
      Promise.all([fetchPageBounds(from), fetchPageBounds(to)]).then(
        ([first, last]) => {
          if (!live) return;
          const counts = new Map(surahs.map((s) => [s.number, s.versesCount]));
          setFound({
            key,
            status: 'ready',
            passage: passageBetween(first.from, last.to, (s) => counts.get(s)),
          });
        },
        () => {
          if (live) setFound({ key, status: 'error', passage: [] });
        },
      );
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [from, to, key, surahs]);

  const current = found?.key === key ? found : null;
  return {
    status: current?.status ?? 'loading',
    passage: current?.passage ?? [],
    retry: () => setAttempt((n) => n + 1),
  };
}
