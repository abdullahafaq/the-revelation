import { describe, expect, it } from 'vitest';
import { parsePreview } from './preview.ts';

describe('parsePreview', () => {
  it('reads a season and a period', () => {
    expect(parsePreview('?preview=ramadan,predawn')).toEqual({ season: 'ramadan', period: 'dawn' });
    expect(parsePreview('?preview=Friday')).toEqual({ season: 'friday' });
    expect(parsePreview('?x=1&preview=evening')).toEqual({ period: 'evening' });
  });

  it('ignores unknown tokens and a missing parameter', () => {
    expect(parsePreview('?preview=bogus,toString,__proto__')).toEqual({});
    expect(parsePreview('')).toEqual({});
  });
});
