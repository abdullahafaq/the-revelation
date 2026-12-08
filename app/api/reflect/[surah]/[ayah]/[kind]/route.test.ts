import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';

const getReflectFeed = vi.fn();
vi.mock('@/lib/qf/reflect', () => ({ getReflectFeed }));

const { GET } = await import('./route.ts');

/** The digest of what notFound() throws; Next's route module answers it with a 404. */
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404';

const call = (surah: string, ayah: string, kind: string) =>
  GET(new Request(`http://localhost/api/reflect/${surah}/${ayah}/${kind}`), {
    params: Promise.resolve({ surah, ayah, kind }),
  });

describe('GET /api/reflect/[surah]/[ayah]/[kind]', () => {
  beforeEach(() => {
    getReflectFeed.mockReset();
  });

  it('is not found for made-up surahs, ayahs and kinds, without calling QF', async () => {
    for (const [surah, ayah, kind] of [
      ['115', '1', 'lessons'],
      ['1', '0', 'lessons'],
      ['1', '8', 'reflections'],
      ['1', '1', 'tafsir'],
      ['1', '1', 'Lessons'],
    ] as const) {
      await expect(call(surah, ayah, kind)).rejects.toMatchObject({ digest: NOT_FOUND });
    }
    expect(getReflectFeed).not.toHaveBeenCalled();
  });

  it('passes the kind through and caches for an hour', async () => {
    const feed = { posts: [], total: 0, moreUrl: 'https://example.test' };
    getReflectFeed.mockResolvedValue(feed);
    for (const kind of ['lessons', 'reflections'] as const) {
      const response = await call('68', '4', kind);
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=3600');
      expect(await response.json()).toEqual(feed);
      expect(getReflectFeed).toHaveBeenLastCalledWith(68, 4, kind);
    }
  });

  it('answers a QF failure with an uncached 502', async () => {
    getReflectFeed.mockRejectedValue(new QfError('network', '/posts'));
    const response = await call('68', '4', 'lessons');
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'upstream' });
  });

  it('rethrows anything that is not a QF failure', async () => {
    getReflectFeed.mockRejectedValue(new TypeError('bug'));
    await expect(call('68', '4', 'lessons')).rejects.toBeInstanceOf(TypeError);
  });
});
