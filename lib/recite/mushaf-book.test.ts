import { describe, expect, it } from 'vitest';
import {
  computeLineScaleX,
  computeLineZoomTransform,
  computeMushafWindow,
  computePageStackThickness,
  formatMushafSessionSummary,
  isSurahLastLine,
  needsMushafRewindow,
  pageTextFit,
} from './mushaf-book.ts';

describe('computeMushafWindow', () => {
  it('mounts RTL descending spread pairs around page 1 in two-page mode', () => {
    const win = computeMushafWindow(1, true, 4);
    expect(win.minPage).toBe(1);
    expect(win.maxPage).toBe(6);
    expect(win.pages).toEqual([6, 5, 4, 3, 2, 1]);
    // Spread 1-2 has leftPage 2 at index 4 in [6,5,4,3,2,1]
    expect(win.startIndex).toBe(4);
  });

  it('aligns mid-book window to odd..even spread boundaries', () => {
    const win = computeMushafWindow(300, true, 4);
    expect(win.minPage % 2).toBe(1);
    expect(win.maxPage % 2).toBe(0);
    expect(win.pages[0]).toBe(win.maxPage);
    expect(win.pages.at(-1)).toBe(win.minPage);
    expect(win.pages[win.startIndex]).toBe(300);
  });

  it('mounts ±4 single pages on phones', () => {
    const win = computeMushafWindow(10, false, 4);
    expect(win.pages).toEqual([14, 13, 12, 11, 10, 9, 8, 7, 6]);
    expect(win.pages[win.startIndex]).toBe(10);
  });

  it('detects when re-windowing is needed near window edges but not at book boundaries', () => {
    const startWin = computeMushafWindow(1, true, 4);
    expect(needsMushafRewindow(1, startWin, true)).toBe(false);
    expect(needsMushafRewindow(3, startWin, true)).toBe(false);
    expect(needsMushafRewindow(5, startWin, true)).toBe(true);

    const endWin = computeMushafWindow(604, true, 4);
    expect(needsMushafRewindow(604, endWin, true)).toBe(false);
    expect(needsMushafRewindow(603, endWin, true)).toBe(false);
  });
});

describe('computeLineZoomTransform', () => {
  it('pans so the active line centres in the viewport at 1.7x scale', () => {
    const book = { left: 220, top: 80, width: 1000, height: 740 };
    const line = { left: 740, top: 220, width: 420, height: 34 };
    const vp = { width: 1440, height: 900 };
    const tf = computeLineZoomTransform(line, book, vp, 1.7);
    expect(tf.scale).toBe(1.7);
    // Line is to the right of book centre -> translateX must shift left (negative)
    expect(tf.translateX).toBeLessThan(0);
    // Line is above book centre -> translateY must shift down (positive)
    expect(tf.translateY).toBeGreaterThan(0);
  });
});

describe('computePageStackThickness', () => {
  it('starts thick on the left at page 1 and thick on the right at page 604', () => {
    const p1 = computePageStackThickness(1, 14, 3);
    expect(p1.rightPx).toBe(3);
    expect(p1.leftPx).toBe(14);

    const p604 = computePageStackThickness(604, 14, 3);
    expect(p604.rightPx).toBe(14);
    expect(p604.leftPx).toBe(3);
  });
});

describe('formatMushafSessionSummary', () => {
  const copy = {
    mushafEndSummary: '{count} verses recited',
    mushafEndSummaryOne: '1 verse recited',
    mushafEndSummaryReview: '{count} verses recited · review {verses}',
    mushafEndSummaryOneReview: '1 verse recited · review {verses}',
  };

  it('uses singular and plural forms accurately', () => {
    expect(formatMushafSessionSummary(1, [], copy)).toBe('1 verse recited');
    expect(formatMushafSessionSummary(7, [], copy)).toBe('7 verses recited');
    expect(formatMushafSessionSummary(1, ['113:2'], copy)).toBe('1 verse recited · review 113:2');
    expect(formatMushafSessionSummary(5, ['113:2', '113:4'], copy)).toBe(
      '5 verses recited · review 113:2, 113:4',
    );
  });
});

describe('computeLineScaleX', () => {
  it('returns 1 when the line fits inside the available width', () => {
    expect(computeLineScaleX(320, 360)).toBe(1);
    expect(computeLineScaleX(360, 360)).toBe(1);
  });

  it('scales down overflowing lines and clamps at 0.86', () => {
    expect(computeLineScaleX(400, 360)).toBe(0.9);
    expect(computeLineScaleX(500, 360)).toBe(0.86);
  });
});

describe('isSurahLastLine', () => {
  const counts = new Map([
    [98, 8],
    [99, 8],
    [100, 11],
  ]);

  it('returns true only when the last token closes the final ayah of its surah', () => {
    expect(
      isSurahLastLine(
        [
          { surah: 99, ayah: 8, charType: 'word' },
          { surah: 99, ayah: 8, charType: 'end' },
        ],
        (s) => counts.get(s),
      ),
    ).toBe(true);

    expect(
      isSurahLastLine(
        [
          { surah: 99, ayah: 7, charType: 'word' },
          { surah: 99, ayah: 7, charType: 'end' },
        ],
        (s) => counts.get(s),
      ),
    ).toBe(false);

    expect(isSurahLastLine([{ surah: 99, ayah: 8, charType: 'word' }], (s) => counts.get(s))).toBe(false);
  });
});

describe('pageTextFit', () => {
  it('keeps the text size when every line fits once squeezed', () => {
    expect(
      pageTextFit(
        [
          [100, 100],
          [110, 100],
          [0, 0],
        ],
        0.86,
      ),
    ).toBe(1);
  });

  it('shrinks the page just enough for its longest line to fit at the squeeze limit', () => {
    const fit = pageTextFit(
      [
        [100, 100],
        [119, 100],
      ],
      0.86,
    );
    expect(fit).toBeLessThan(1);
    expect(119 * fit * 0.86).toBeLessThanOrEqual(100);
    expect(119 * (fit + 0.01) * 0.86).toBeGreaterThan(100);
  });
});
