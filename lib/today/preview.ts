import type { PeriodId } from './period.ts';

export type SeasonPreview = 'ramadan' | 'friday' | 'countdown' | 'normal';

export interface TodayPreview {
  season?: SeasonPreview;
  period?: PeriodId;
}

/** The query parameter the demo video uses; read only in the browser, so the cached page stays one entry. */
export const PREVIEW_PARAM = 'preview';

const SEASONS: Record<string, SeasonPreview> = {
  ramadan: 'ramadan',
  friday: 'friday',
  countdown: 'countdown',
  normal: 'normal',
};
/** Period tokens, shared with the pre-paint script so both read `?preview=` the same way. */
export const PERIOD_TOKENS: Readonly<Record<string, PeriodId>> = {
  predawn: 'dawn',
  dawn: 'dawn',
  day: 'day',
  evening: 'evening',
  night: 'night',
};

/** `?preview=ramadan,predawn`: comma-separated tokens, one season and one period at most; unknown ones are ignored. */
export function parsePreview(search: string): TodayPreview {
  const raw = new URLSearchParams(search).get(PREVIEW_PARAM) ?? '';
  const preview: TodayPreview = {};
  for (const token of raw.toLowerCase().split(',')) {
    const name = token.trim();
    const season = Object.hasOwn(SEASONS, name) ? SEASONS[name] : undefined;
    const period = Object.hasOwn(PERIOD_TOKENS, name) ? PERIOD_TOKENS[name] : undefined;
    if (season) preview.season = season;
    if (period) preview.period = period;
  }
  return preview;
}
