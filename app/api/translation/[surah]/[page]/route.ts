import { notFound } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { isTranslationOffered } from '@/lib/content/site';
import { getTranslationPage } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { getChapterMeta } from '@/lib/quran/chapters';
import { pagesFor } from '@/lib/quran/paging';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';

// Never in KV, like /api/verses: 114 surahs × their pages × every offered translation would spend
// the free tier's daily writes, and the default translation already has its own path (D-086).
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';
/** Generous upper bound for the id's digits; the allowlist is the real check. */
const MAX_TRANSLATION_ID = 100_000;

/** One offered translation's text for verse page `page` of a surah, by verse key. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ surah: string; page: string }> },
): Promise<Response> {
  const raw = await params;
  const surah = parseRouteInt(raw.surah, 1, SURAH_COUNT);
  const chapter = getChapterMeta().find((c) => c.number === surah);
  if (!chapter) notFound();
  const page = parseRouteInt(raw.page, 1, pagesFor(chapter.versesCount));
  if (page === null) notFound();
  const id = parseRouteInt(request.nextUrl.searchParams.get('id') ?? '', 1, MAX_TRANSLATION_ID);
  if (id === null || !isTranslationOffered(id)) notFound();
  try {
    const translation = await getTranslationPage(chapter.number, { page, translationId: id });
    return Response.json(translation, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
