'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWithRetry } from '../async/fetch-retry.ts';
import type { Verse } from '../qf/types.ts';
import type { MomentData } from './types.ts';

export interface SurahStoryAnswer {
  data: MomentData;
  highlight: Verse | null;
}

function isAnswer(value: unknown): value is SurahStoryAnswer {
  return Boolean((value as SurahStoryAnswer | null)?.data?.story?.moment);
}

/**
 * One surah's story slides, fetched only when someone asks to watch them (D-168). Closing, or asking
 * for another, drops an answer still on its way, so a story never opens over something begun since.
 */
export function useSurahStory() {
  const [loading, setLoading] = useState<number | null>(null);
  const [shown, setShown] = useState<SurahStoryAnswer | null>(null);
  const request = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setLoading(null);
    setShown(null);
  }, []);
  useEffect(() => () => request.current?.abort(), []);

  /** Says how it went; "dropped" when something else was asked for meanwhile. */
  const open = useCallback(async (surah: number): Promise<'shown' | 'failed' | 'dropped'> => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setShown(null);
    setLoading(surah);
    let answer: unknown = null;
    try {
      const response = await fetchWithRetry(`/api/recite/story/${surah}`, { signal: controller.signal });
      if (response.ok) answer = await response.json();
    } catch {
      // No network: told as "failed" below, unless it was dropped.
    }
    if (controller.signal.aborted) return 'dropped';
    setLoading(null);
    if (!isAnswer(answer)) return 'failed';
    setShown(answer);
    return 'shown';
  }, []);

  return { loading, shown, open, close };
}
