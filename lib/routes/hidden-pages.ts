// Pages built from QF content that must render on their first request (not at build, D-034) and
// then be cached as one entry: each public path is a next.config rewrite to a hidden dynamic route
// under one root (D-036, D-037). The strings live here so next.config.ts, proxy.ts and
// scripts/warm.ts cannot drift apart.

/** The hidden root. proxy.ts repeats it as a literal in its matcher, which Next reads statically. */
const HIDDEN_ROOT = '/cached';
/** The one value each hidden route's dynamic segment accepts. */
export const HIDDEN_PARAM = 'all';

/** Folder under app/(app)/cached or app/(story)/cached → the public path that rewrites to it. */
export const HIDDEN_PAGES = {
  quran: '/quran',
  today: '/today',
  journey: '/journey',
  story: '/story',
  feelings: '/feelings',
  duas: '/duas',
  explore: '/explore',
  ambient: '/ambient',
  'they-ask': '/they-ask',
  across: '/across',
  questions: '/questions',
  profile: '/profile',
} as const;

export type HiddenPage = keyof typeof HIDDEN_PAGES;

export function hiddenPath(page: HiddenPage): string {
  return `${HIDDEN_ROOT}/${page}/${HIDDEN_PARAM}`;
}

/** Any direct request to the hidden root or below; proxy.ts answers these with the 404 page. */
export function isHiddenPath(pathname: string): boolean {
  return pathname === HIDDEN_ROOT || pathname.startsWith(`${HIDDEN_ROOT}/`);
}
