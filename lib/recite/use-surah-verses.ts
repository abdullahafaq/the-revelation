'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWithRetry } from '@/lib/async/fetch-retry';
import type { Verse, VersePage } from '@/lib/qf/types';

const VERSES_PER_PAGE = 50;

function isVersePage(value: unknown): value is VersePage {
  return typeof value === 'object' && value !== null && Array.isArray((value as VersePage).verses);
}

export type VersesStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Loads QF verses for a surah range via `/api/verses/{surah}/{page}`, keeping an in-memory cache
 * per surah+page so re-entering Find or Practise is immediate.
 */
export function useSurahVerses(surah: number | null, fromAyah: number, toAyah: number) {
  const cacheRef = useRef<Map<string, Verse[]>>(new Map());
  const [verses, setVerses] = useState<Verse[]>([]);
  const [status, setStatus] = useState<VersesStatus>('idle');
  const [retryTick, setRetryTick] = useState(0);

  const retry = useCallback(() => setRetryTick((n) => n + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retryTick triggers a re-fetch on retry.
  useEffect(() => {
    if (surah === null) {
      setVerses([]);
      setStatus('idle');
      return;
    }

    const startPage = Math.max(1, Math.floor((Math.max(1, fromAyah) - 1) / VERSES_PER_PAGE) + 1);
    const endPage = Math.max(startPage, Math.floor((Math.max(1, toAyah) - 1) / VERSES_PER_PAGE) + 1);
    let cancelled = false;

    const load = async () => {
      setStatus('loading');
      try {
        const collected: Verse[] = [];
        for (let page = startPage; page <= endPage; page++) {
          const cacheKey = `${surah}:${page}`;
          let pageVerses = cacheRef.current.get(cacheKey);
          if (!pageVerses) {
            const response = await fetchWithRetry(`/api/verses/${surah}/${page}`);
            if (!response.ok) throw new Error(`verses ${response.status}`);
            const data: unknown = await response.json();
            if (!isVersePage(data)) throw new Error('verses: unexpected response');
            pageVerses = data.verses;
            cacheRef.current.set(cacheKey, pageVerses);
          }
          collected.push(...pageVerses);
        }
        if (cancelled) return;
        const filtered = collected.filter((v) => v.number >= fromAyah && v.number <= toAyah);
        setVerses(filtered);
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [surah, fromAyah, toAyah, retryTick]);

  return { verses, status, retry };
}
