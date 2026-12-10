'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSyncStores } from '@/lib/progress/ProgressProvider';
import type { QfActivityDay } from './heatmap';
import { loadPart, type Part } from './load-part';

/**
 * Quran ID's reading days for one calendar year; signed out there are none to ask for, so the
 * heatmap runs on this device's read surahs alone. `asked` records each year read so far and
 * whether it had reading, so the year control knows how far back to offer.
 */
export function useYearActivity(year: number): {
  signedIn: boolean;
  days: Part<QfActivityDay[]>;
  asked: ReadonlyMap<number, boolean>;
  retry: () => void;
} {
  const { quranId } = useSyncStores();
  const [days, setDays] = useState<Part<QfActivityDay[]>>(
    quranId ? { status: 'loading' } : { status: 'ready', value: [] },
  );
  const [asked, setAsked] = useState<ReadonlyMap<number, boolean>>(new Map());
  const [attempt, setAttempt] = useState(0);

  // A new account (sign in or out) starts the years again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the store is the trigger.
  useEffect(() => {
    setAsked(new Map());
  }, [quranId]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the attempt is the retry's trigger.
  useEffect(() => {
    if (!quranId) {
      setDays({ status: 'ready', value: [] });
      return;
    }
    let live = true;
    const cancel = loadPart(
      () =>
        quranId.getActivityDays(`${year}-01-01`, `${year}-12-31`).then((value) => {
          if (live) setAsked((before) => new Map(before).set(year, value.length > 0));
          return value;
        }),
      setDays,
    );
    return () => {
      live = false;
      cancel();
    };
  }, [quranId, year, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { signedIn: quranId !== null, days, asked, retry };
}
