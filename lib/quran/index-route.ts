// /quran is served by a rewrite to a hidden dynamic route so it renders on its first request and
// is cached like the surah pages (D-036). The strings live here so next.config.ts, proxy.ts and
// scripts/warm.ts cannot drift apart.
export const QURAN_INDEX_PATH = '/quran';
export const QURAN_INDEX_VIEW = 'all';
export const QURAN_INDEX_HIDDEN_ROOT = '/quran-index';
export const QURAN_INDEX_HIDDEN_PATH = `${QURAN_INDEX_HIDDEN_ROOT}/${QURAN_INDEX_VIEW}`;

/** "Why two orders?" goes to the landing page's Two orders card until the explainer exists (M4). */
export const ORDERS_EXPLAINER_HREF = '/#inside';
