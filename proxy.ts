import { type NextRequest, NextResponse } from 'next/server';
import { isFeelingPath } from './lib/feelings/feeling-paths.ts';
import { isReaderPath } from './lib/quran/reader-paths.ts';
import { isHiddenPath } from './lib/routes/hidden-pages.ts';

// Made-up surah, feeling, verse-page, translation-page, audio, tafsir and reflection URLs get the 404 page here, before rendering, so they are never
// cached: every distinct cached 404 would cost a KV write against the daily cap (D-031).
export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (!isHiddenPath(pathname) && (isReaderPath(pathname) || isFeelingPath(pathname)))
    return NextResponse.next();
  return NextResponse.rewrite(new URL('/_not-found', request.url), {
    status: 404,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export const config = {
  matcher: [
    '/quran/:path+',
    '/feelings/:path+',
    // Must stay a literal: Next reads `config` statically. Same root as HIDDEN_ROOT (D-037).
    '/cached/:path*',
    '/api/verses/:path*',
    '/api/mushaf/:path*',
    '/api/translation/:path*',
    '/api/audio/:path*',
    '/api/tafsir/:path*',
    '/api/reflect/:path*',
  ],
};
