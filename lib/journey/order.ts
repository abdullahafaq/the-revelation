import type { JourneyMode } from './layout-types.ts';

// `/journey?order=mushaf` is the juz road; the revelation road is the page without the param, so
// /journey stays one cached entry and the order is read only in the browser.
const ORDER_PARAM = 'order';
const MUSHAF = 'mushaf';

/** The road a URL's query asks for. */
export function modeFromSearch(search: string): JourneyMode {
  return new URLSearchParams(search).get(ORDER_PARAM) === MUSHAF ? 'juz' : 'rev';
}

/** The same URL showing `mode`, every other param and the hash kept. */
export function orderHref(href: string, mode: JourneyMode): string {
  const url = new URL(href);
  if (mode === 'juz') url.searchParams.set(ORDER_PARAM, MUSHAF);
  else url.searchParams.delete(ORDER_PARAM);
  return url.toString();
}

/** A relative path showing `mode` (`/journey` or `/journey?order=mushaf`). */
export function orderPath(path: string, mode: JourneyMode): string {
  return mode === 'juz' ? `${path}?${ORDER_PARAM}=${MUSHAF}` : path;
}
