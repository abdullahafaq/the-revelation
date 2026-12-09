'use client';

import { useCallback, useLayoutEffect, useState } from 'react';
import { parsePreview } from '../today/preview.ts';
import { type TodaySeason, todaySeason } from '../today/season.ts';
import type { JourneyMode } from './layout-types.ts';
import { modeFromSearch, orderHref } from './order.ts';

const NO_SEASON: TodaySeason = { kind: 'none' };

/**
 * Which road the page walks, and the season that lights the juz road's "Tonight". Both are read in
 * the browser only, before the first paint after hydration, so the cached page stays one entry:
 * the order from `?order=mushaf`, the season by Today's rule (`?preview=ramadan` previews it).
 * Picking a road rewrites the URL in place, so Back from a surah returns to the same road.
 */
export function useRoadOrder(countdownDays: number) {
  const [mode, setMode] = useState<JourneyMode>('rev');
  const [season, setSeason] = useState<TodaySeason>(NO_SEASON);

  useLayoutEffect(() => {
    const { search } = window.location;
    setMode(modeFromSearch(search));
    setSeason(todaySeason(new Date(), countdownDays, parsePreview(search).season));
  }, [countdownDays]);

  const pick = useCallback((next: JourneyMode) => {
    setMode(next);
    window.history.replaceState(window.history.state, '', orderHref(window.location.href, next));
  }, []);

  return { mode, season, pick };
}
