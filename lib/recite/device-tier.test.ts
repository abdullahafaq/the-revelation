import { describe, expect, it } from 'vitest';
import { listenerTier } from './device-tier.ts';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

describe('listenerTier', () => {
  it('gives computers the full model, whatever the window width', () => {
    expect(listenerTier({ userAgent: MAC, maxTouchPoints: 0 })).toBe('full');
    expect(listenerTier({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', deviceMemory: 8 })).toBe('full');
  });

  it('gives phones, tablets and low-memory devices the lite model', () => {
    expect(listenerTier({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe(
      'lite',
    );
    expect(listenerTier({ userAgent: MAC, maxTouchPoints: 5 })).toBe('lite');
    expect(listenerTier({ userAgent: 'Mozilla/5.0 (Linux; Android 15) Mobile' })).toBe('lite');
    expect(listenerTier({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', deviceMemory: 2 })).toBe('lite');
  });
});
