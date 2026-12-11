import { describe, expect, it } from 'vitest';
import { analyticsAllowed, asksForConsent, CONSENT_KEY, readConsent } from './consent.ts';

function memory(entries: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}

describe('asksForConsent', () => {
  it('asks on European time zones only', () => {
    expect(asksForConsent('Europe/London')).toBe(true);
    expect(asksForConsent('Europe/Berlin')).toBe(true);
    expect(asksForConsent('Atlantic/Canary')).toBe(true);
    expect(asksForConsent('America/New_York')).toBe(false);
    expect(asksForConsent('Asia/Karachi')).toBe(false);
    expect(asksForConsent(undefined)).toBe(false);
  });
});

describe('analyticsAllowed', () => {
  it('follows a saved choice anywhere', () => {
    expect(analyticsAllowed('denied', 'America/Chicago')).toBe(false);
    expect(analyticsAllowed('granted', 'Europe/Paris')).toBe(true);
  });

  it('waits for a choice in Europe and counts elsewhere', () => {
    expect(analyticsAllowed(null, 'Europe/Paris')).toBe(false);
    expect(analyticsAllowed(null, 'Asia/Dubai')).toBe(true);
  });
});

describe('readConsent', () => {
  it('reads only the two known values', () => {
    expect(readConsent(memory({ [CONSENT_KEY]: 'granted' }))).toBe('granted');
    expect(readConsent(memory({ [CONSENT_KEY]: 'yes' }))).toBeNull();
    expect(readConsent(null)).toBeNull();
  });
});
