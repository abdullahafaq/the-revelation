import { describe, expect, it } from 'vitest';
import {
  ayahFontSize,
  clampPos,
  closeBy,
  nextPos,
  paintingParts,
  prevPos,
  swipeDir,
  timelinePct,
  yearPct,
} from './navigate.ts';

const counts = [5, 7, 6, 4, 8, 9];
const marks = [610, 613, 619, 622, 624, 632];

function countOf(part: number): number {
  return counts[part - 1] ?? 0;
}

function allPositions() {
  return counts.flatMap((count, p) => Array.from({ length: count }, (_, idx) => ({ part: p + 1, idx })));
}

describe('moving between screens', () => {
  it('goes to the next screen, then the next part', () => {
    expect(nextPos({ part: 1, idx: 2 }, counts)).toEqual({ part: 1, idx: 3 });
    expect(nextPos({ part: 1, idx: 4 }, counts)).toEqual({ part: 2, idx: 0 });
  });

  it('stops at the ending', () => {
    expect(nextPos({ part: 6, idx: 8 }, counts)).toBeNull();
  });

  it('goes back a screen, and from an opener to the previous part last screen', () => {
    expect(prevPos({ part: 2, idx: 3 }, counts)).toEqual({ part: 2, idx: 2 });
    expect(prevPos({ part: 2, idx: 0 }, counts)).toEqual({ part: 1, idx: 4 });
    expect(prevPos({ part: 1, idx: 0 }, counts)).toBeNull();
  });

  it('walks forward then back over every screen', () => {
    const all = allPositions();
    all.forEach((pos, i) => {
      const following = all[i + 1];
      if (!following) return;
      expect(nextPos(pos, counts)).toEqual(following);
      expect(prevPos(following, counts)).toEqual(pos);
    });
  });

  it('clamps any position to a real screen', () => {
    expect(clampPos({ part: 9, idx: 99 }, counts)).toEqual({ part: 6, idx: 8 });
    expect(clampPos({ part: 0, idx: -3 }, counts)).toEqual({ part: 1, idx: 0 });
    expect(clampPos({ part: 3, idx: 40 }, counts)).toEqual({ part: 3, idx: 5 });
  });
});

describe('timelinePct', () => {
  it('is 0 at the very start and 100 on the ending', () => {
    expect(timelinePct({ part: 1, idx: 0 }, marks, 5, false)).toBe(0);
    expect(timelinePct({ part: 6, idx: 8 }, marks, 9, true)).toBe(100);
  });

  it('only moves forward over all screens in order', () => {
    const values = allPositions().map(({ part, idx }) =>
      timelinePct({ part, idx }, marks, countOf(part), part === 6 && idx === countOf(6) - 1),
    );
    values.forEach((value, i) => {
      expect(value).toBeGreaterThanOrEqual(values[i - 1] ?? 0);
    });
  });

  it('puts a part opener on its mark', () => {
    expect(timelinePct({ part: 3, idx: 0 }, marks, 6, false)).toBeCloseTo(((619 - 610) / 22) * 100);
  });
});

describe('yearPct', () => {
  it('places the first and last years at the ends and the rest in between', () => {
    expect(yearPct(610)).toBe(0);
    expect(yearPct(632)).toBe(100);
    expect(yearPct(621)).toBeCloseTo(50);
  });
});

describe('paintingParts', () => {
  it("wants the current part's painting and the next one", () => {
    expect(paintingParts(1, 6)).toEqual([1, 2]);
    expect(paintingParts(4, 6)).toEqual([4, 5]);
  });

  it('wants only the last painting on the last part', () => {
    expect(paintingParts(6, 6)).toEqual([6]);
  });
});

describe('swipeDir', () => {
  it('reads a long mostly horizontal drag, left meaning next', () => {
    expect(swipeDir(-70, 10)).toBe(1);
    expect(swipeDir(70, 10)).toBe(-1);
  });

  it('ignores short or diagonal drags', () => {
    expect(swipeDir(70, 60)).toBe(0);
    expect(swipeDir(60, 0)).toBe(0);
  });
});

describe('ayahFontSize', () => {
  it('steps down for longer text and for narrow screens', () => {
    expect(ayahFontSize(95, false)).toBe(46);
    expect(ayahFontSize(95, true)).toBe(28);
    expect(ayahFontSize(50, false)).toBe(54);
    expect(ayahFontSize(50, true)).toBe(32);
    expect(ayahFontSize(30, false)).toBe(62);
    expect(ayahFontSize(30, true)).toBe(36);
  });
});

describe('closeBy', () => {
  const origin = 'https://quranrevelation.org';
  const base = {
    referrer: '',
    origin,
    historyLength: 5,
    documentUrl: `${origin}/story`,
    pathname: '/story',
  };

  it('links home after a direct load with no referrer', () => {
    expect(closeBy(base)).toBe('link');
  });

  it('goes back after a full load from this site', () => {
    expect(closeBy({ ...base, referrer: `${origin}/journey`, historyLength: 2 })).toBe('back');
  });

  it('goes back after a soft navigation, whatever the referrer says', () => {
    expect(closeBy({ ...base, documentUrl: `${origin}/journey` })).toBe('back');
    expect(closeBy({ ...base, documentUrl: `${origin}/journey`, referrer: 'https://example.com/x' })).toBe(
      'back',
    );
  });

  it('links when we came from elsewhere or the history is a single entry', () => {
    expect(closeBy({ ...base, referrer: 'https://example.com/x' })).toBe('link');
    expect(closeBy({ ...base, referrer: `${origin}/journey`, historyLength: 1 })).toBe('link');
    expect(closeBy({ ...base, documentUrl: `${origin}/journey`, historyLength: 1 })).toBe('link');
  });

  it('lets the referrer decide when the entry name is unreadable or missing', () => {
    expect(closeBy({ ...base, documentUrl: 'not a url', referrer: `${origin}/a` })).toBe('back');
    expect(closeBy({ ...base, documentUrl: '' })).toBe('link');
  });
});
