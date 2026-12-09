import { describe, expect, it } from 'vitest';
import { timeZoneFrom } from './time-zone.ts';

describe('timeZoneFrom', () => {
  it('defaults to UTC without a header', () => {
    expect(timeZoneFrom(null)).toBe('UTC');
    expect(timeZoneFrom('')).toBe('UTC');
  });

  it('keeps a zone the runtime lists', () => {
    expect(timeZoneFrom('America/New_York')).toBe('America/New_York');
    expect(timeZoneFrom('Europe/London')).toBe('Europe/London');
  });

  it('accepts UTC spelled the ways browsers send it', () => {
    for (const zone of ['UTC', 'Etc/UTC', 'GMT']) expect(timeZoneFrom(zone)).toBe('UTC');
  });

  it('accepts a newer name the runtime lists under its older alias', () => {
    // Firefox and newer Chrome say Asia/Kolkata; the runtime's list only has Asia/Calcutta.
    expect(Intl.supportedValuesOf('timeZone')).toContain(timeZoneFrom('Asia/Kolkata'));
  });

  it('falls back to UTC for anything that is not a listed zone', () => {
    for (const zone of ['Not/AZone', '+05:30', 'EST5EDT; drop', 'x'.repeat(200)]) {
      expect(timeZoneFrom(zone)).toBe('UTC');
    }
  });
});
