import { notFound } from 'next/navigation';
import { getSite } from '@/lib/content/site';
import { getVersesPage } from '@/lib/qf/content';
import { getChapterMeta } from '@/lib/quran/chapters';
import { pagesFor } from '@/lib/quran/paging';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';

// Path params, not a query string, so each page is its own KV entry; 6 days as D-023 (D-031).
export const revalidate = 518400;
export const dynamicParams = true;

export function generateStaticParams(): { surah: string; page: string }[] {
  return [];
}

/**
 * Verse page `page` (50 ayahs) of a surah, for the reader's later pages. A QfError is left to
 * throw: Next caches a returned status, so a returned 502 would be served for 6 days (D-031).
 */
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
  const verses = await getVersesPage(chapter.number, {
    page,
    translationId: getSite().quran.translationId,
  });
  return Response.json(verses);
}
