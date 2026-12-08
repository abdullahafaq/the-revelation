import { describe, expect, it } from 'vitest';
import { siteSchema } from './schemas.ts';
import { getSite } from './site.ts';

describe('site quran settings', () => {
  it('refuses a default reciter that is also hidden', () => {
    const site = structuredClone(getSite());
    site.quran.hiddenReciters = [site.quran.defaultReciterId];
    expect(siteSchema.safeParse(site).success).toBe(false);
  });

  it('accepts hidden reciters other than the default', () => {
    const site = structuredClone(getSite());
    site.quran.hiddenReciters = [site.quran.defaultReciterId + 1];
    expect(siteSchema.safeParse(site).success).toBe(true);
  });
});
