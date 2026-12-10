import { describe, expect, it } from 'vitest';
import { BROWSER_PAGE_CACHE, revalidateInBrowser } from './browser-cache.ts';

function page(type: string, cache: string | null, status = 200) {
  const headers = new Headers({ 'content-type': type, etag: '"e1"' });
  if (cache) headers.set('cache-control', cache);
  return new Response('<p>hi</p>', { status, headers });
}

describe('revalidateInBrowser', () => {
  it('replaces the CDN cache header on a prerendered page', async () => {
    const out = revalidateInBrowser(
      page('text/html; charset=utf-8', 's-maxage=515472, stale-while-revalidate=2592000'),
    );
    expect(out.headers.get('cache-control')).toBe(BROWSER_PAGE_CACHE);
    expect(out.headers.get('etag')).toBe('"e1"');
    expect(out.status).toBe(200);
    expect(await out.text()).toBe('<p>hi</p>');
  });

  it('does the same for the RSC payload of a client navigation', () => {
    const out = revalidateInBrowser(page('text/x-component', 's-maxage=60, stale-while-revalidate=99'));
    expect(out.headers.get('cache-control')).toBe(BROWSER_PAGE_CACHE);
  });

  it('leaves static files and API answers alone', () => {
    const css = page('text/css', 'public, max-age=31536000, immutable');
    expect(revalidateInBrowser(css)).toBe(css);
    const api = page('application/json', 'private, max-age=86400');
    expect(revalidateInBrowser(api)).toBe(api);
    const dynamic = page('text/html', 'private, no-cache, no-store, max-age=0, must-revalidate');
    expect(revalidateInBrowser(dynamic)).toBe(dynamic);
  });
});
