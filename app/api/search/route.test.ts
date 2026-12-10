import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';
import { MAX_SEARCH_QUERY } from '@/lib/search/query';

const searchQuranWords = vi.fn();
vi.mock('@/lib/search/search-words', () => ({ searchQuranWords }));

const { GET } = await import('./route.ts');

const call = (query?: string, limit?: string) => {
  const params = new URLSearchParams();
  if (query !== undefined) params.set('q', query);
  if (limit !== undefined) params.set('limit', limit);
  const qs = params.toString();
  return GET(new Request(`http://localhost/api/search${qs ? `?${qs}` : ''}`));
};

describe('GET /api/search', () => {
  beforeEach(() => {
    searchQuranWords.mockReset();
  });

  it('rejects empty or overlong queries with 400 without calling QF', async () => {
    for (const q of [undefined, '', '   ', 'a'.repeat(MAX_SEARCH_QUERY + 1)]) {
      const response = await call(q);
      expect(response.status).toBe(400);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
    expect(searchQuranWords).not.toHaveBeenCalled();
  });

  it('accepts ?limit= clamped 1–10 and rejects invalid limit values', async () => {
    searchQuranWords.mockResolvedValue({
      matches: [{ key: '18:10', surah: 18, ayah: 10, text: 'Grant us mercy.' }],
      surahs: [],
      partial: false,
    });

    const five = await call('mercy', '5');
    expect(five.status).toBe(200);
    expect(searchQuranWords).toHaveBeenLastCalledWith(
      'mercy',
      expect.objectContaining({ limit: 5, signal: expect.any(AbortSignal) }),
    );

    const clamped = await call('mercy', '50');
    expect(clamped.status).toBe(200);
    expect(searchQuranWords).toHaveBeenLastCalledWith('mercy', expect.objectContaining({ limit: 10 }));

    for (const bad of ['0', '-2', 'abc', '1.5']) {
      const res = await call('mercy', bad);
      expect(res.status).toBe(400);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
    }
  });

  it('returns hydrated ayah results with short public cache when complete and no-store when partial', async () => {
    searchQuranWords.mockResolvedValueOnce({
      matches: [{ key: '18:10', surah: 18, ayah: 10, text: 'Grant us mercy.' }],
      surahs: [18],
      partial: false,
    });
    const full = await call('  mercy  ');
    expect(full.status).toBe(200);
    expect(full.headers.get('Cache-Control')).toBe('public, max-age=300');
    await expect(full.json()).resolves.toEqual({
      results: [{ key: '18:10', surah: 18, ayah: 10, text: 'Grant us mercy.' }],
      surahs: [18],
    });

    searchQuranWords.mockResolvedValueOnce({
      matches: [{ key: '18:10', surah: 18, ayah: 10, text: 'Grant us mercy.' }],
      surahs: [],
      partial: true,
    });
    const partial = await call('mercy');
    expect(partial.status).toBe(200);
    expect(partial.headers.get('Cache-Control')).toBe('no-store');
  });

  it('answers a QF failure with an uncached 502', async () => {
    searchQuranWords.mockRejectedValue(new QfError('timeout', '/search/api/v1/search'));
    const response = await call('mercy');
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('rethrows non-QF errors', async () => {
    searchQuranWords.mockRejectedValue(new TypeError('boom'));
    await expect(call('mercy')).rejects.toBeInstanceOf(TypeError);
  });
});
