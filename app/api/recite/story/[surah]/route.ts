import { notFound } from 'next/navigation';
import { QfError } from '@/lib/qf/errors';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import { loadStoryMoment } from '@/lib/recite/load-story-moment';

// Never in KV (D-086, D-124): browser-cached for a day; QF errors return uncached 502.
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

/** A surah's story presentation, for "Read the story" in Recite's mushaf. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ surah: string }> },
): Promise<Response> {
  const raw = await params;
  const n = parseRouteInt(raw.surah, 1, SURAH_COUNT);
  if (n === null) notFound();
  try {
    const moment = await loadStoryMoment(n);
    if (!moment) notFound();
    return Response.json(moment, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
