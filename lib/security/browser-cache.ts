import { STALE_PAGE_FLAG } from '../prepaint/stale-page-script.ts';

/**
 * Next marks prerendered pages `s-maxage=…, stale-while-revalidate=…`, meant for a CDN. Browsers obey
 * stale-while-revalidate too: Chrome on a phone showed a page saved before a deploy, whose CSS that
 * deploy had removed, unstyled until a reload. Our pages are cached in Workers KV, not by a CDN, so
 * browsers are told to check for a newer page on every visit instead (D-105).
 */
export const BROWSER_PAGE_CACHE = 'public, max-age=0, must-revalidate';

const PAGE_TYPE = /^(text\/html|text\/x-component)\b/;
const CDN_DIRECTIVE = /s-maxage|stale-while-revalidate/;

export function revalidateInBrowser(response: Response): Response {
  const type = response.headers.get('content-type') ?? '';
  const cache = response.headers.get('cache-control') ?? '';
  if (!PAGE_TYPE.test(type) || !CDN_DIRECTIVE.test(cache)) return response;
  const fixed = new Response(response.body, response);
  fixed.headers.set('Cache-Control', BROWSER_PAGE_CACHE);
  return fixed;
}

/**
 * A tab a phone restores from memory can hold HTML from any earlier deploy, older than the stale-page
 * script (D-105), whose scripts that deploy removed. When such a script 404s, answer it with a tiny
 * script that reloads the page once, so the browser fetches the current page. It shares the stale-page
 * flag, which the current page clears once its styles arrive, so it can never loop (D-125).
 * A constant string we wrote; no data is interpolated into it (D-032).
 */
export const SKEW_RELOAD_SCRIPT = `try{if(!sessionStorage.getItem(${JSON.stringify(STALE_PAGE_FLAG)})){sessionStorage.setItem(${JSON.stringify(STALE_PAGE_FLAG)},'1');location.reload();}}catch(e){}`;

const BUILD_SCRIPT = /^\/_next\/static\/.+\.js$/;

export function reloadOnMissingScript(request: Request, response: Response): Response {
  if (response.status !== 404 || request.method !== 'GET') return response;
  if (!BUILD_SCRIPT.test(new URL(request.url).pathname)) return response;
  return new Response(SKEW_RELOAD_SCRIPT, {
    status: 200,
    headers: {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
