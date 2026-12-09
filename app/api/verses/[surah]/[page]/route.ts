import { notFound } from 'next/navigation';
import { getSite } from '@/lib/content/site';
import { getVersesPage } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { getChapterMeta } from '@/lib/quran/chapters';
import { pagesFor } from '@/lib/quran/paging';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';

// Never in KV, like tafsir: on Workers a cached render could store a failed response for the
// life of the build, and these pages cost up to 190 writes a deploy (D-039).
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

/** Verse page `page` (50 ayahs) of a surah, for the reader's later pages and Today's Continue line. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ surah: string; page: string }> },
): Promise<Response> {
  const raw = await params;
  const surah = parseRouteInt(raw.surah, 1, SURAH_COUNT);
  const chapter = getChapterMeta().find((c) => c.number === surah);
  if (!chapter) notFound();
  const page = parseRouteInt(raw.page, 1, pagesFor(chapter.versesCount));
  if (page === null) notFound();
  try {
    const verses = await getVersesPage(chapter.number, {
      page,
      translationId: getSite().quran.translationId,
    });
    return Response.json(verses, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
