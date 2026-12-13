import { describe, expect, it } from 'vitest';
import { downloadView, nextLoadView } from './load-view.ts';

const TOTAL = 68_114_094;

describe('nextLoadView', () => {
  const start = downloadView(0, TOTAL);

  it('reports real megabytes', () => {
    expect(nextLoadView(start, 31_400_000, TOTAL)).toEqual({
      kind: 'download',
      mb: 31,
      totalMb: 68,
      fraction: 31_400_000 / TOTAL,
    });
  });

  it('keeps the same view within one megabyte, so it renders once', () => {
    const a = nextLoadView(start, 31_400_000, TOTAL);
    expect(nextLoadView(a, 31_500_000, TOTAL)).toBe(a);
  });

  it('says "getting ready" once every byte is in', () => {
    expect(nextLoadView(start, TOTAL, TOTAL)).toEqual({ kind: 'ready-soon' });
  });
});
