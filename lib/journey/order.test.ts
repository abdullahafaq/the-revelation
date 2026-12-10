import { describe, expect, it } from 'vitest';
import { modeFromSearch, orderHref, orderPath } from './order.ts';

describe('modeFromSearch', () => {
  it('reads the juz road from ?order=mushaf and the revelation road otherwise', () => {
    expect(modeFromSearch('?order=mushaf')).toBe('juz');
    expect(modeFromSearch('?preview=ramadan&order=mushaf')).toBe('juz');
    expect(modeFromSearch('')).toBe('rev');
    expect(modeFromSearch('?order=juz')).toBe('rev');
  });
});

describe('orderHref', () => {
  it('sets the order for the juz road and keeps the other params', () => {
    expect(orderHref('https://x.org/journey?preview=ramadan', 'juz')).toBe(
      'https://x.org/journey?preview=ramadan&order=mushaf',
    );
  });

  it('drops the order for the revelation road, keeping the hash', () => {
    expect(orderHref('https://x.org/journey?order=mushaf#top', 'rev')).toBe('https://x.org/journey#top');
  });
});

describe('orderPath', () => {
  it('appends ?order=mushaf for the juz road and returns the bare path for revelation', () => {
    expect(orderPath('/journey', 'juz')).toBe('/journey?order=mushaf');
    expect(orderPath('/journey', 'rev')).toBe('/journey');
  });
});
