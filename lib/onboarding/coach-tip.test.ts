import { describe, expect, it } from 'vitest';
import { consumeCoachTip, markCoachTip } from './coach-tip.ts';

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  } as unknown as Storage;
}

describe('coach tip hand-off', () => {
  it('shows once, on the surah the card opened', () => {
    const storage = memory();
    markCoachTip(96, storage);
    expect(consumeCoachTip(96, Date.now(), storage)).toBe(true);
    expect(consumeCoachTip(96, Date.now(), storage)).toBe(false);
  });

  it('is used up by a different surah, and never shows there', () => {
    const storage = memory();
    markCoachTip(96, storage);
    expect(consumeCoachTip(1, Date.now(), storage)).toBe(false);
    expect(consumeCoachTip(96, Date.now(), storage)).toBe(false);
  });

  it('goes stale after a minute', () => {
    const storage = memory();
    markCoachTip(1, storage);
    expect(consumeCoachTip(1, Date.now() + 61_000, storage)).toBe(false);
  });

  it('reads nothing without storage', () => {
    expect(consumeCoachTip(1, Date.now(), null)).toBe(false);
  });
});
