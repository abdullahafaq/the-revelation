import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';
import { MAX_SEARCH_QUERY } from '@/lib/search/query';

const search = vi.fn();
vi.mock('@/lib/qf/content', () => ({ search }));

const { GET } = await import('./route.ts');

const call = (query?: string) =>
  GET(
    new Request(`http://localhost/api/search${query !== undefined ? `?q=${encodeURIComponent(query)}` : ''}`),
  );

describe('GET /api/search', () => {
  beforeEach(() => {
    search.mockReset();
  });

  it('rejects empty or overlong queries with 400 without calling QF', async () => {
    for (const q of [undefined, '', '   ', 'a'.repeat(MAX_SEARCH_QUERY + 1)]) {
      const response = await call(q);
      expect(response.status).toBe(400);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
    expect(search).not.toHaveBeenCalled();
  });

  it('returns filtered ayah results with short public cache', async () => {
    search.mockResolvedValue([
      { key: '18', type: 'surah', text: 'Al-Kahf', arabic: null },
      { key: '18:10', type: 'ayah', text: 'Grant us mercy.', arabic: null },
    ]);
    const response = await call('  mercy  ');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=300');
    expect(search).toHaveBeenCalledWith(
      'mercy',
      expect.objectContaining({ translationId: expect.any(Number) }),
    );
    await expect(response.json()).resolves.toEqual({
      results: [{ key: '18:10', surah: 18, ayah: 10, text: 'Grant us mercy.' }],
    });
  });

  it('answers a QF failure with an uncached 502', async () => {
    search.mockRejectedValue(new QfError('timeout', '/search/api/v1/search'));
    const response = await call('mercy');
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('rethrows non-QF errors', async () => {
    search.mockRejectedValue(new TypeError('boom'));
    await expect(call('mercy')).rejects.toBeInstanceOf(TypeError);
  });
});
