import type { LoadProgress } from '@tilawa/core';
import { describe, expect, it } from 'vitest';
import { downloadView, nextLoadView } from './load-view.ts';

const at = (
  stage: LoadProgress['stage'],
  loaded: number,
  total: number,
  fromCache = false,
): LoadProgress => ({
  stage,
  loaded,
  total,
  fraction: loaded / total,
  fromCache,
});

describe('nextLoadView', () => {
  const start = downloadView(0, 68_114_094);

  it('reports real megabytes of the model', () => {
    expect(nextLoadView(start, at('model', 31_400_000, 68_114_094))).toEqual({
      kind: 'download',
      mb: 31,
      totalMb: 68,
      fraction: 31_400_000 / 68_114_094,
    });
  });

  it('keeps the same view within one megabyte, so it renders once', () => {
    const a = nextLoadView(start, at('model', 31_400_000, 68_114_094));
    expect(nextLoadView(a, at('model', 31_500_000, 68_114_094))).toBe(a);
  });

  it('never counts the reference file as the download', () => {
    expect(nextLoadView(start, at('reference', 8_000_000, 8_517_268))).toBe(start);
  });

  it('says "getting ready" once the model is in, or when it was saved', () => {
    expect(nextLoadView(start, at('model', 68_114_094, 68_114_094)).kind).toBe('ready-soon');
    expect(nextLoadView(start, at('model', 68_114_094, 68_114_094, true)).kind).toBe('ready-soon');
    expect(nextLoadView(start, at('warmup', 0, 1)).kind).toBe('ready-soon');
  });
});
