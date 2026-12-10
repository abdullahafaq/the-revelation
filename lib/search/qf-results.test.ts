import { describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';
import { extractAyahSearchKeys, resolveWordMatches } from './qf-results';

describe('extractAyahSearchKeys', () => {
  it('keeps valid non-transliteration ayah keys and drops surah, out-of-range and transliteration-only hits', () => {
    const out = extractAyahSearchKeys(
      [
        { key: '36', type: 'surah', text: 'Ya-Sin', arabic: null, isTransliteration: false },
        { key: '18:17', type: 'ayah', text: 'Watara ashshamsa...', arabic: null, isTransliteration: true },
        { key: '1:1', type: 'ayah', text: 'Mixed snippet', arabic: null, isTransliteration: false },
        { key: '1:99', type: 'ayah', text: 'Out of bounds ayah', arabic: null },
        { key: '02:255', type: 'ayah', text: 'Non-canonical leading zero', arabic: null },
        { key: '2:255', type: 'translation', text: 'Other translation snippet', arabic: null },
        { key: '18:10', type: 'ayah', text: 'Extra beyond limit', arabic: null },
      ],
      2,
    );
    expect(out).toEqual([
      { key: '1:1', surah: 1, ayah: 1 },
      { key: '2:255', surah: 2, ayah: 255 },
    ]);
  });
});

describe('resolveWordMatches', () => {
  it('replaces QF search snippets with the site translation and never shows transliteration', async () => {
    const fetchVerse = vi.fn(async (key: string) => ({
      translation: key === '18:9' ? 'Site translation for 18:9.' : null,
    }));
    const matches = await resolveWordMatches(
      [
        { key: '18:17', type: 'ayah', text: 'Watara ashshamsa...', arabic: null, isTransliteration: true },
        {
          key: '18:9',
          type: 'ayah',
          text: 'Wrong translation snippet',
          arabic: null,
          isTransliteration: false,
        },
        { key: '18:10', type: 'ayah', text: 'Another snippet', arabic: null, isTransliteration: false },
      ],
      fetchVerse,
      10,
    );
    expect(fetchVerse).toHaveBeenCalledTimes(2);
    expect(fetchVerse).not.toHaveBeenCalledWith('18:17');
    expect(matches).toEqual([{ key: '18:9', surah: 18, ayah: 9, text: 'Site translation for 18:9.' }]);
  });

  it('rethrows a QfError when every verse fetch fails', async () => {
    const fetchVerse = vi.fn().mockRejectedValue(new QfError('timeout', '/verses/by_key/1:1'));
    await expect(
      resolveWordMatches([{ key: '1:1', type: 'ayah', text: 'x', arabic: null }], fetchVerse),
    ).rejects.toBeInstanceOf(QfError);
  });
});
