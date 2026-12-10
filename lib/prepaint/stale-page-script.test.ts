import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { STALE_PAGE_FLAG, STALE_PAGE_SCRIPT } from './stale-page-script.ts';

function run(gutter: string, flag: string | null) {
  const store = new Map<string, string>(flag ? [[STALE_PAGE_FLAG, flag]] : []);
  let onLoad: (() => void) | undefined;
  let reloads = 0;
  runInNewContext(STALE_PAGE_SCRIPT, {
    addEventListener: (type: string, fn: () => void) => {
      if (type === 'load') onLoad = fn;
    },
    getComputedStyle: () => ({ getPropertyValue: () => gutter }),
    document: { documentElement: {} },
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
    location: {
      reload: () => {
        reloads += 1;
      },
    },
  });
  onLoad?.();
  return { reloads, flag: store.get(STALE_PAGE_FLAG) ?? null };
}

describe('stale page script', () => {
  it('does nothing when the styles loaded, and clears an old flag', () => {
    expect(run('48px', '1')).toEqual({ reloads: 0, flag: null });
  });

  it('reloads once when the styles are missing', () => {
    expect(run('', null)).toEqual({ reloads: 1, flag: '1' });
  });

  it('never reloads twice in a row', () => {
    expect(run('', '1')).toEqual({ reloads: 0, flag: '1' });
  });
});
