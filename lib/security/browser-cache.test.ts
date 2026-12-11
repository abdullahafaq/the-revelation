import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  BROWSER_PAGE_CACHE,
  reloadOnMissingScript,
  revalidateInBrowser,
  SKEW_RELOAD_SCRIPT,
} from './browser-cache.ts';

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

describe('reloadOnMissingScript', () => {
  const req = (path: string, method = 'GET') => new Request(`https://quranrevelation.org${path}`, { method });
  const notFound = () => new Response('nope', { status: 404, headers: { 'content-type': 'text/html' } });

  it('answers a removed build script with a one-time reload', async () => {
    const out = reloadOnMissingScript(req('/_next/static/chunks/app/layout-abc123.js'), notFound());
    expect(out.status).toBe(200);
    expect(out.headers.get('content-type')).toContain('javascript');
    expect(out.headers.get('cache-control')).toBe('no-store');
    expect(await out.text()).toBe(SKEW_RELOAD_SCRIPT);
  });

  it('leaves found files, other 404s and non-GET requests alone', () => {
    const ok = new Response('x', { status: 200 });
    expect(reloadOnMissingScript(req('/_next/static/chunks/a.js'), ok)).toBe(ok);
    const css = notFound();
    expect(reloadOnMissingScript(req('/_next/static/css/a.css'), css)).toBe(css);
    const page = notFound();
    expect(reloadOnMissingScript(req('/nothing.js'), page)).toBe(page);
    const post = notFound();
    expect(reloadOnMissingScript(req('/_next/static/chunks/a.js', 'POST'), post)).toBe(post);
  });

  it('reloads once, then stays put while the flag is set', () => {
    const store = new Map<string, string>();
    let reloads = 0;
    const ctx = {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      location: { reload: () => (reloads += 1) },
    };
    runInNewContext(SKEW_RELOAD_SCRIPT, ctx);
    runInNewContext(SKEW_RELOAD_SCRIPT, ctx);
    expect(reloads).toBe(1);
  });
});
