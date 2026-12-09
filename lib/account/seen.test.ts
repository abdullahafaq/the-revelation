import { describe, expect, it, vi } from 'vitest';
import { ACCOUNT_SEEN_ATTRIBUTE, ACCOUNT_SEEN_KEY, rememberSeen } from './seen.ts';

function root() {
  const attributes = new Map<string, string>();
  return {
    attributes,
    element: { setAttribute: (k: string, v: string) => attributes.set(k, v) } as unknown as Element,
  };
}

describe('rememberSeen', () => {
  it('keeps only in or out under its key, and marks the page', () => {
    const setItem = vi.fn();
    const page = root();
    rememberSeen('in', { setItem } as unknown as Storage, page.element);
    expect(setItem).toHaveBeenCalledWith(ACCOUNT_SEEN_KEY, 'in');
    expect(page.attributes.get(ACCOUNT_SEEN_ATTRIBUTE)).toBe('in');
  });

  it('still marks the page when storage refuses', () => {
    const page = root();
    const setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    expect(() => rememberSeen('out', { setItem } as unknown as Storage, page.element)).not.toThrow();
    expect(page.attributes.get(ACCOUNT_SEEN_ATTRIBUTE)).toBe('out');
  });
});
