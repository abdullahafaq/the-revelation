import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSite } from '@/lib/content/site';
import { QfError } from '@/lib/qf/errors';

const getTranslationPage = vi.fn();
vi.mock('@/lib/qf/content', () => ({ getTranslationPage }));

const { GET } = await import('./route.ts');

/** The digest of what notFound() throws; Next's route module answers it with a 404. */
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404';

const offered = getSite().quran.translations.map((t) => t.id);
const anOffered = offered.find((id) => id !== getSite().quran.translationId) ?? offered[0] ?? 0;
const notOffered = Math.max(...offered) + 1;

const call = (surah: string, page: string, id: string) =>
  GET(new NextRequest(`http://localhost/api/translation/${surah}/${page}?id=${id}`), {
    params: Promise.resolve({ surah, page }),
  });

describe('GET /api/translation/[surah]/[page]', () => {
  beforeEach(() => {
    getTranslationPage.mockReset();
  });

  it('serves an offered translation with a browser-only cache', async () => {
    getTranslationPage.mockResolvedValue({ translationId: anOffered, texts: {} });
    const response = await call('2', '6', String(anOffered));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(getTranslationPage).toHaveBeenCalledWith(2, { page: 6, translationId: anOffered });
  });

  it('is not found for an id outside the allowlist, without calling QF', async () => {
    for (const id of [String(notOffered), '0', '', 'abc', `0${anOffered}`]) {
      await expect(call('2', '1', id)).rejects.toMatchObject({ digest: NOT_FOUND });
    }
    expect(getTranslationPage).not.toHaveBeenCalled();
  });

  it('is not found past the last page, without calling QF', async () => {
    for (const [surah, page] of [
      ['2', '7'],
      ['2', '0'],
      ['115', '1'],
    ] as const) {
      await expect(call(surah, page, String(anOffered))).rejects.toMatchObject({ digest: NOT_FOUND });
    }
    expect(getTranslationPage).not.toHaveBeenCalled();
  });

  it('answers a QF failure with an uncached 502', async () => {
    getTranslationPage.mockRejectedValue(new QfError('network', '/oauth2/token'));
    const response = await call('2', '2', String(anOffered));
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('rethrows anything that is not a QF failure', async () => {
    getTranslationPage.mockRejectedValue(new TypeError('boom'));
    await expect(call('2', '2', String(anOffered))).rejects.toBeInstanceOf(TypeError);
  });
});
