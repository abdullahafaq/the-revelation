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
