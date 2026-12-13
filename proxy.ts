import { type NextRequest, NextResponse } from 'next/server';
import { isFeelingPath } from './lib/feelings/feeling-paths.ts';
import { isReaderPath } from './lib/quran/reader-paths.ts';
import { practiseHref } from './lib/recite/range.ts';
import { isHiddenPath } from './lib/routes/hidden-pages.ts';
import { resolveShortLink } from './lib/routes/short-links.ts';

const GUARDED_PREFIXES = [
  '/quran/',
  '/feelings/',
  '/api/verses/',
  '/api/mushaf/',
  '/api/translation/',
  '/api/audio/',
  '/api/tafsir/',
  '/api/reflect/',
];

function isGuardedPath(pathname: string): boolean {
  return isHiddenPath(pathname) || GUARDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

// Made-up surah, feeling, verse-page, translation-page, audio, tafsir and reflection URLs get the
// 404 page here before rendering (D-031); short links get permanent 308 redirects (D-145).
export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  if (isGuardedPath(pathname)) {
    if (!isHiddenPath(pathname) && (isReaderPath(pathname) || isFeelingPath(pathname))) {
      return NextResponse.next();
    }
    return NextResponse.rewrite(new URL('/_not-found', request.url), {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  // Practise lived on /recite until D-170: links to it (the verse menu, Today, bookmarks) still land on
  // their passage. Here rather than in the page, which has already begun to stream.
  if (pathname === '/recite' && request.nextUrl.searchParams.get('mode') === 'practise') {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    return NextResponse.redirect(new URL(practiseHref(params), request.url), 307);
  }

  const target = resolveShortLink(pathname);
  if (target) {
    return NextResponse.redirect(new URL(target, request.url), 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Run on non-static routes so short links (/2:255, /kahf, /juz/30, /page/602) and D-031/D-037 guards both work.
    '/((?!_next/|images/|ort/|og/|icons/|fonts/|.*\\..*).*)',
  ],
};
