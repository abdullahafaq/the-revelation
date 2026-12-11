import { MUSHAF_PAGES } from './mushaf-lines.ts';

export interface MushafSpread {
  /** In RTL two-page spread, the odd page sits on the right; in single-page mode, this is the only page. */
  rightPage: number;
  /** In RTL two-page spread, the even page sits on the left; null in single-page mode or if out of range. */
  leftPage: number | null;
}

export function clampMushafPage(page: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.min(MUSHAF_PAGES, Math.max(1, Math.trunc(page)));
}

/**
 * Computes the visible spread for a given page.
 * In two-page RTL desktop mode: odd pages are on the right, even pages on the left (1–2, 3–4, …, 603–604).
 */
export function spreadForPage(page: number, twoPage: boolean): MushafSpread {
  const p = clampMushafPage(page);
  if (!twoPage) return { rightPage: p, leftPage: null };
  const odd = p % 2 === 1 ? p : p - 1;
  const even = odd + 1 <= MUSHAF_PAGES ? odd + 1 : null;
  return { rightPage: odd, leftPage: even };
}

export function spreadContains(spread: MushafSpread, page: number): boolean {
  return spread.rightPage === page || spread.leftPage === page;
}

export function nextSpreadPage(page: number, twoPage: boolean): number | null {
  const current = spreadForPage(page, twoPage);
  const next = twoPage ? current.rightPage + 2 : current.rightPage + 1;
  return next <= MUSHAF_PAGES ? next : null;
}

export function prevSpreadPage(page: number, twoPage: boolean): number | null {
  const current = spreadForPage(page, twoPage);
  const prev = twoPage ? current.rightPage - 2 : current.rightPage - 1;
  return prev >= 1 ? prev : null;
}

export type TurnTransition = 'none' | 'turn-next' | 'turn-prev' | 'fade';

/**
 * Decides how to transition from `currentPage` to `targetPage`:
 * - Same spread → 'none'
 * - Adjacent next spread → 'turn-next' (3D page turn forward)
 * - Adjacent previous spread → 'turn-prev' (3D page turn backward)
 * - Jump of more than one spread → 'fade' (quick crossfade)
 */
export function turnDecision(currentPage: number, targetPage: number, twoPage: boolean): TurnTransition {
  const cur = spreadForPage(currentPage, twoPage);
  const tgt = spreadForPage(targetPage, twoPage);
  if (cur.rightPage === tgt.rightPage) return 'none';
  const step = twoPage ? 2 : 1;
  const delta = tgt.rightPage - cur.rightPage;
  if (delta === step) return 'turn-next';
  if (delta === -step) return 'turn-prev';
  return 'fade';
}

/** Returns page numbers to preload (one spread before and one spread after). */
export function adjacentPagesToPreload(page: number, twoPage: boolean): number[] {
  const pages: number[] = [];
  const prev = prevSpreadPage(page, twoPage);
  const next = nextSpreadPage(page, twoPage);
  if (prev !== null) {
    const s = spreadForPage(prev, twoPage);
    pages.push(s.rightPage);
    if (s.leftPage !== null) pages.push(s.leftPage);
  }
  if (next !== null) {
    const s = spreadForPage(next, twoPage);
    pages.push(s.rightPage);
    if (s.leftPage !== null) pages.push(s.leftPage);
  }
  return pages;
}
