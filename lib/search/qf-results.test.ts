import { describe, expect, it } from 'vitest';
import { filterAyahSearchResults } from './qf-results';

describe('filterAyahSearchResults', () => {
  it('keeps only valid ayah results with non-empty text and enforces the limit', () => {
    const out = filterAyahSearchResults(
      [
        { key: '36', type: 'surah', text: 'Ya-Sin', arabic: null },
        { key: '1:1', type: 'ayah', text: 'In the name of Allah.', arabic: null },
        { key: '1:99', type: 'ayah', text: 'Out of bounds ayah', arabic: null },
        { key: '2:255', type: 'ayah', text: '   ', arabic: null },
        { key: '02:255', type: 'ayah', text: 'Non-canonical leading zero', arabic: null },
        { key: '2:255', type: 'translation', text: 'Allah - there is no deity except Him.', arabic: null },
        { key: '18:10', type: 'ayah', text: 'Our Lord, grant us from Yourself mercy.', arabic: null },
      ],
      2,
    );
    expect(out).toEqual([
      { key: '1:1', surah: 1, ayah: 1, text: 'In the name of Allah.' },
      { key: '2:255', surah: 2, ayah: 255, text: 'Allah - there is no deity except Him.' },
    ]);
  });
});
