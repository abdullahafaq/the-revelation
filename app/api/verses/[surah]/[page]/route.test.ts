import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';

const getVersesPage = vi.fn();
vi.mock('@/lib/qf/content', () => ({ getVersesPage }));

const { GET } = await import('./route.ts');

/** The digest of what notFound() throws; Next's route module answers it with a 404. */
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404';

const call = (surah: string, page: string) =>
  GET(new Request(`http://localhost/api/verses/${surah}/${page}`), {
    params: Promise.resolve({ surah, page }),
  });

describe('GET /api/verses/[surah]/[page]', () => {
  beforeEach(() => {
    getVersesPage.mockReset();
  });

  it('answers a QF failure with an uncached 502', async () => {
    getVersesPage.mockRejectedValue(new QfError('network', '/oauth2/token'));
    const response = await call('2', '2');
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('rethrows anything that is not a QF failure', async () => {
    getVersesPage.mockRejectedValue(new TypeError('boom'));
    await expect(call('2', '2')).rejects.toBeInstanceOf(TypeError);
  });

  it('is not found past the last page, without calling QF', async () => {
    for (const [surah, page] of [
      ['2', '7'],
      ['2', '0'],
      ['115', '1'],
      ['02', '1'],
    ] as const) {
      await expect(call(surah, page)).rejects.toMatchObject({ digest: NOT_FOUND });
    }
    expect(getVersesPage).not.toHaveBeenCalled();
  });

  it('asks QF for the requested page', async () => {
    getVersesPage.mockResolvedValue({ verses: [], nextPage: null, totalVerses: 286 });
    const response = await call('2', '6');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(getVersesPage).toHaveBeenCalledWith(2, expect.objectContaining({ page: 6 }));
  });
});
