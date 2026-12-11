import { describe, expect, it } from 'vitest';
import { getSite } from '../content/site.ts';
import { pickAccountPrefs } from './account-prefs.ts';

const offered = getSite().quran.translations.map((t) => t.id);
const notOffered = Math.max(...offered) + 1;

describe('pickAccountPrefs', () => {
  it('keeps a reciter the site shows and the first translation it offers', () => {
    const [first, second] = offered;
    expect(
      pickAccountPrefs({ reciterId: 9, translationIds: [notOffered, second ?? 0, first ?? 0] }, [7, 9]),
    ).toEqual({
      reciterId: 9,
      translationId: second,
    });
  });

  it('drops what the site does not offer', () => {
    expect(pickAccountPrefs({ reciterId: 158, translationIds: [notOffered] }, [7, 9])).toEqual({
      reciterId: null,
      translationId: null,
    });
    expect(pickAccountPrefs({}, [7])).toEqual({ reciterId: null, translationId: null });
  });
});
