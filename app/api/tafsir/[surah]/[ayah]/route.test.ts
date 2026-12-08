import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';

const getTafsir = vi.fn();
vi.mock('@/lib/qf/content', () => ({ getTafsir }));

const { GET } = await import('./route.ts');

/** The digest of what notFound() throws; Next's route module answers it with a 404. */
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404';

const call = (surah: string, ayah: string) =>
  GET(new Request(`http://localhost/api/tafsir/${surah}/${ayah}`), {
    params: Promise.resolve({ surah, ayah }),
  });

describe('GET /api/tafsir/[surah]/[ayah]', () => {
  beforeEach(() => {
    getTafsir.mockReset();
  });

  it('is not found for made-up surahs and ayahs, without calling QF', async () => {
    for (const [surah, ayah] of [
      ['115', '1'],
      ['1', '0'],
      ['1', '8'],
      ['01', '1'],
      ['1', 'x'],
    ] as const) {
      await expect(call(surah, ayah)).rejects.toMatchObject({ digest: NOT_FOUND });
    }
    expect(getTafsir).not.toHaveBeenCalled();
  });

  it('returns the passage with a day of browser cache', async () => {
    const tafsir = { resourceName: 'x', verseKeys: ['68:4'], paragraphs: ['p'] };
    getTafsir.mockResolvedValue(tafsir);
    const response = await call('68', '4');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(await response.json()).toEqual(tafsir);
    expect(getTafsir).toHaveBeenCalledWith('68:4', expect.any(Number));
  });

  it('answers an ayah with no commentary with empty data, not an error', async () => {
    getTafsir.mockRejectedValue(new QfError('not_found', '/tafsirs', 404));
    const response = await call('68', '4');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ resourceName: '', verseKeys: [], paragraphs: [] });
  });

  it('answers a QF failure with an uncached 502', async () => {
    getTafsir.mockRejectedValue(new QfError('server', '/tafsirs', 500));
    const response = await call('68', '4');
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'upstream' });
  });

  it('rethrows anything that is not a QF failure', async () => {
    getTafsir.mockRejectedValue(new TypeError('bug'));
    await expect(call('68', '4')).rejects.toBeInstanceOf(TypeError);
  });
});
