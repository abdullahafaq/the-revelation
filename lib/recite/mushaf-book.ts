import { fill } from '../text/template.ts';
import { MUSHAF_PAGES } from './mushaf-lines.ts';
import { clampMushafPage, spreadForPage } from './mushaf-spread.ts';
import type { BoxRect } from './tracking.ts';

export interface MushafWindow {
  /**
   * Mounted mushaf page numbers ordered in reverse (descending) for RTL StPageFlip:
   * in landscape two-page mode, StPageFlip pairs `[index, index+1]` as `[left, right]`,
   * so `[4, 3, 2, 1]` renders Page 2 on the left and Page 1 on the right, and curling
   * the left page right (`flipPrev`) naturally advances to Pages 4–3.
   */
  pages: number[];
  /** Index inside `pages` corresponding to `currentPage`'s spread. */
  startIndex: number;
  minPage: number;
  maxPage: number;
}

/**
 * Computes the windowed set of mushaf pages (±`radius` around `currentPage`) to mount in StPageFlip,
 * aligned to RTL two-page spread boundaries (`odd` on right, `even` on left).
 */
export function computeMushafWindow(currentPage: number, twoPage: boolean, radius = 4): MushafWindow {
  const clamped = clampMushafPage(currentPage);
  const spread = spreadForPage(clamped, twoPage);

  let minPage = Math.max(1, spread.rightPage - radius);
  let maxPage = Math.min(MUSHAF_PAGES, (spread.leftPage ?? spread.rightPage) + radius);

  if (twoPage) {
    // Ensure minPage is odd (right-hand page) and maxPage is even (left-hand page) so every
    // StPageFlip pair `[even, odd]` forms a true RTL spread.
    if (minPage % 2 === 0) minPage = Math.max(1, minPage - 1);
    if (maxPage % 2 === 1) maxPage = Math.min(MUSHAF_PAGES, maxPage + 1);
  }

  const pages: number[] = [];
  for (let p = maxPage; p >= minPage; p--) {
    pages.push(p);
  }

  const anchorPage = twoPage && spread.leftPage !== null ? spread.leftPage : spread.rightPage;
  const startIndex = Math.max(0, pages.indexOf(anchorPage));

  return { pages, startIndex, minPage, maxPage };
}

/**
 * Returns true when `currentPage` has reached the outer edge of the mounted window
 * (and more pages exist beyond that edge in the 604-page mushaf).
 */
export function needsMushafRewindow(currentPage: number, win: MushafWindow, twoPage: boolean): boolean {
  const clamped = clampMushafPage(currentPage);
  if (clamped < win.minPage || clamped > win.maxPage) return true;
  const margin = twoPage ? 2 : 1;
  if (clamped - win.minPage < margin && win.minPage > 1) return true;
  if (win.maxPage - clamped < margin && win.maxPage < MUSHAF_PAGES) return true;
  return false;
}

export interface BookZoomTransform {
  scale: number;
  translateX: number;
  translateY: number;
}

/**
 * Computes the spring camera transform (`scale` + pan) that centres the active mushaf line
 * in the viewport while reciting.
 */
export function computeLineZoomTransform(
  lineRect: BoxRect,
  bookRect: BoxRect,
  viewport: { width: number; height: number },
  scale = 1.7,
): BookZoomTransform {
  const bookCenterX = bookRect.left + bookRect.width / 2;
  const bookCenterY = bookRect.top + bookRect.height / 2;
  const lineCenterX = lineRect.left + lineRect.width / 2;
  const lineCenterY = lineRect.top + lineRect.height / 2;

  const targetX = viewport.width / 2;
  const targetY = viewport.height * 0.48;

  // When scaling around the book's centre, a point at offset `(dx, dy)` from book centre moves to
  // `(bookCenterX + dx * scale + tx, bookCenterY + dy * scale + ty)`.
  const dx = lineCenterX - bookCenterX;
  const dy = lineCenterY - bookCenterY;

  const rawTx = targetX - (bookCenterX + dx * scale);
  const rawTy = targetY - (bookCenterY + dy * scale);

  const maxTx = Math.max(0, (bookRect.width * scale) / 2);
  const maxTy = Math.max(0, (bookRect.height * scale) / 2);

  return {
    scale,
    translateX: Math.round(Math.max(-maxTx, Math.min(maxTx, rawTx)) * 10) / 10,
    translateY: Math.round(Math.max(-maxTy, Math.min(maxTy, rawTy)) * 10) / 10,
  };
}

/**
 * Computes physical stacked page-edge thickness (in px) on each side of the open RTL mushaf:
 * - Right side = pages already turned (1 .. currentPage)
 * - Left side = pages remaining (currentPage .. 604)
 */
export function computePageStackThickness(
  currentPage: number,
  maxPx = 14,
  minPx = 3,
): { rightPx: number; leftPx: number } {
  const p = clampMushafPage(currentPage);
  const progress = (p - 1) / (MUSHAF_PAGES - 1);
  const span = Math.max(0, maxPx - minPx);
  return {
    rightPx: Math.round((minPx + progress * span) * 10) / 10,
    leftPx: Math.round((minPx + (1 - progress) * span) * 10) / 10,
  };
}

/** Formats the bottom summary strip shown when stopping recitation in the mushaf. */
export function formatMushafSessionSummary(
  recitedCount: number,
  reviewAyahs: readonly string[],
  copy: Record<string, string>,
): string {
  if (reviewAyahs.length > 0) {
    const list = reviewAyahs.slice(0, 4).join(', ');
    if (recitedCount === 1) {
      return fill(copy.mushafEndSummaryOneReview ?? '1 verse recited · review {verses}', { verses: list });
    }
    return fill(copy.mushafEndSummaryReview ?? '{count} verses recited · review {verses}', {
      count: recitedCount,
      verses: list,
    });
  }
  if (recitedCount === 1) {
    return copy.mushafEndSummaryOne ?? '1 verse recited';
  }
  return fill(copy.mushafEndSummary ?? '{count} verses recited', { count: recitedCount });
}

/** The most a mushaf line is squeezed horizontally before the page's text shrinks instead. */
export const MIN_LINE_SCALE = 0.84;

/**
 * The factor a page's text size is multiplied by so its longest line fits at `minScale`: 1 when every
 * line already fits squeezed. Lines are `[naturalWidth, availableWidth]`; hidden ones (width 0) are skipped.
 */
export function pageTextFit(
  lines: readonly (readonly [number, number])[],
  minScale = MIN_LINE_SCALE,
): number {
  let worst = 1;
  for (const [natural, available] of lines) {
    if (available > 0) worst = Math.max(worst, natural / available);
  }
  const limit = 1 / minScale;
  return worst <= limit ? 1 : Math.floor((limit / worst) * 1000) / 1000;
}

/**
 * Horizontal scale factor for a full-width justified mushaf line when its natural word width
 * overflows the line box. Clamped to `minScale` (default 0.86) so characters never crush.
 */
export function computeLineScaleX(naturalWidth: number, availableWidth: number, minScale = 0.86): number {
  if (availableWidth <= 0 || naturalWidth <= availableWidth + 0.5) return 1;
  return Math.max(minScale, Math.round((availableWidth / naturalWidth) * 1000) / 1000);
}

/**
 * Returns true when a word line ends a surah (its last token is the end-of-ayah marker of the
 * surah's final verse). Such lines are centred in printed Madinah mushafs rather than stretched.
 */
export function isSurahLastLine(
  words: readonly { surah: number; ayah: number; charType: 'word' | 'end' }[],
  versesCountFor: (surah: number) => number | undefined,
): boolean {
  const last = words.at(-1);
  if (last?.charType !== 'end') return false;
  const total = versesCountFor(last.surah);
  return total !== undefined && last.ayah === total;
}
