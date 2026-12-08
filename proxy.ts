import { type NextRequest, NextResponse } from 'next/server';
import { isHiddenIndexPath, isReaderPath } from './lib/quran/reader-paths.ts';

// Made-up surah, verse-page, audio, tafsir and reflection URLs get the 404 page here, before rendering, so they are never
// cached: every distinct cached 404 would cost a KV write against the daily cap (D-031).
export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (!isHiddenIndexPath(pathname) && isReaderPath(pathname)) return NextResponse.next();
  return NextResponse.rewrite(new URL('/_not-found', request.url), {
    status: 404,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export const config = {
  matcher: [
    '/quran/:path+',
    // Must stay a literal: Next reads `config` statically. Same root as QURAN_INDEX_HIDDEN_ROOT.
    '/quran-index/:path*',
    '/api/verses/:path*',
    '/api/audio/:path*',
    '/api/tafsir/:path*',
    '/api/reflect/:path*',
  ],
};
