import { describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';
import { extractAyahSearchKeys, extractSurahNavHits, resolveWordMatches } from './qf-results';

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

describe('extractSurahNavHits', () => {
  it('extracts canonical surah numbers from QF navigation hits', () => {
    expect(
      extractSurahNavHits([
        { key: '36', type: 'surah', text: 'Ya-Sin', arabic: null },
        { key: '18', type: 'chapter', text: 'Al-Kahf', arabic: null },
        { key: '36', type: 'surah', text: 'Duplicate', arabic: null },
        { key: '12', type: 'juz', text: 'Juz 12', arabic: null },
        { key: '1:1', type: 'ayah', text: 'Ayah', arabic: null },
        { key: '999', type: 'surah', text: 'Out of range', arabic: null },
      ]),
    ).toEqual([36, 18]);
  });
});

describe('resolveWordMatches', () => {
  it('replaces QF search snippets with the site translation and never shows transliteration', async () => {
    const fetchVerse = vi.fn(async (key: string) => ({
      translation: key === '18:9' ? 'Site translation for 18:9.' : null,
    }));
    const resolved = await resolveWordMatches(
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
      { limit: 10 },
    );
    expect(fetchVerse).toHaveBeenCalledTimes(2);
    expect(fetchVerse).not.toHaveBeenCalledWith('18:17');
    expect(resolved).toEqual({
      matches: [{ key: '18:9', surah: 18, ayah: 9, text: 'Site translation for 18:9.' }],
      surahs: [],
      partial: false,
    });
  });

  it('retries a failed hydration once before dropping it and marks partial when any row fails', async () => {
    let callsFor1 = 0;
    const fetchVerse = vi.fn(async (key: string) => {
      if (key === '1:1') {
        callsFor1++;
        if (callsFor1 === 1) throw new QfError('timeout', '/verses/by_key/1:1');
        return { translation: 'Recovered on retry.' };
      }
      throw new QfError('timeout', `/verses/by_key/${key}`);
    });
    const resolved = await resolveWordMatches(
      [
        { key: '1:1', type: 'ayah', text: 'x', arabic: null },
        { key: '1:2', type: 'ayah', text: 'y', arabic: null },
      ],
      fetchVerse,
    );
    expect(callsFor1).toBe(2);
    expect(fetchVerse).toHaveBeenCalledTimes(4);
    expect(resolved).toEqual({
      matches: [{ key: '1:1', surah: 1, ayah: 1, text: 'Recovered on retry.' }],
      surahs: [],
      partial: true,
    });
  });

  it('stops fan-out early when signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchVerse = vi.fn();
    await expect(
      resolveWordMatches([{ key: '1:1', type: 'ayah', text: 'x', arabic: null }], fetchVerse, {
        signal: controller.signal,
      }),
    ).rejects.toBeInstanceOf(QfError);
    expect(fetchVerse).not.toHaveBeenCalled();
  });

  it('rethrows a QfError when every verse fetch fails', async () => {
    const fetchVerse = vi.fn().mockRejectedValue(new QfError('timeout', '/verses/by_key/1:1'));
    await expect(
      resolveWordMatches([{ key: '1:1', type: 'ayah', text: 'x', arabic: null }], fetchVerse),
    ).rejects.toBeInstanceOf(QfError);
  });
});
