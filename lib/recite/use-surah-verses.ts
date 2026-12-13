'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchWithRetry } from '@/lib/async/fetch-retry';
import type { Verse, VersePage } from '@/lib/qf/types';

const VERSES_PER_PAGE = 50;

function isVersePage(value: unknown): value is VersePage {
  return typeof value === 'object' && value !== null && Array.isArray((value as VersePage).verses);
}

export type VersesStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Pages already fetched in this visit, so moving between passages and screens is immediate. */
const pages = new Map<string, Verse[]>();

async function versePage(surah: number, page: number): Promise<Verse[]> {
  const key = `${surah}:${page}`;
  const cached = pages.get(key);
  if (cached) return cached;
  const response = await fetchWithRetry(`/api/verses/${surah}/${page}`);
  if (!response.ok) throw new Error(`verses ${response.status}`);
  const data: unknown = await response.json();
  if (!isVersePage(data)) throw new Error('verses: unexpected response');
  pages.set(key, data.verses);
  return data.verses;
}

/** Loads QF's verses for part of a surah, through `/api/verses/{surah}/{page}`. */
export function useSurahVerses(surah: number | null, fromAyah: number, toAyah: number) {
  const [verses, setVerses] = useState<Verse[]>([]);
  const [status, setStatus] = useState<VersesStatus>('idle');
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks again after a failure.
  useEffect(() => {
    setVerses([]);
    if (surah === null) {
      setStatus('idle');
      return;
    }
    let live = true;
    setStatus('loading');
    const first = Math.ceil(Math.max(1, fromAyah) / VERSES_PER_PAGE);
    const last = Math.ceil(Math.max(fromAyah, toAyah) / VERSES_PER_PAGE);
    const numbers = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    Promise.all(numbers.map((page) => versePage(surah, page))).then(
      (loaded) => {
        if (!live) return;
        setVerses(loaded.flat().filter((v) => v.number >= fromAyah && v.number <= toAyah));
        setStatus('ready');
      },
      () => {
        if (live) setStatus('error');
      },
    );
    return () => {
      live = false;
    };
  }, [surah, fromAyah, toAyah, attempt]);

  return { verses, status, retry };
}
