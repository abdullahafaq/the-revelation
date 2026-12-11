import { notFound } from 'next/navigation';
import { getMushafPage } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { getChapterMeta } from '@/lib/quran/chapters';
import { parseRouteInt } from '@/lib/quran/route-params';
import { buildMushafPageLines, MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';

// Never in KV (D-086, D-114): browser-cached for 24h; QF errors return uncached 502.
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

const versesBySurah = new Map(getChapterMeta().map((c) => [c.number, c.versesCount]));

/** One page (1..604) of the 15-line Madani mushaf, structured into header, bismillah, and word lines. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string }> },
): Promise<Response> {
  const raw = await params;
  const page = parseRouteInt(raw.page, 1, MUSHAF_PAGES);
  if (page === null) notFound();
  try {
    const rawVerses = await getMushafPage(page);
    const payload = buildMushafPageLines(page, rawVerses, (s) => versesBySurah.get(s));
    return Response.json(payload, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
