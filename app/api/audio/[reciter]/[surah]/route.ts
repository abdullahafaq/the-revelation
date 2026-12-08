import { notFound } from 'next/navigation';
import { isReciterShown } from '@/lib/content/site';
import { getChapterAudio, getChapterReciters } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';

// Never in KV: 21 reciters × 114 surahs could spend the free tier's daily writes (D-031).
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

async function isChapterReciter(id: number): Promise<boolean> {
  const reciters = await getChapterReciters();
  return reciters.some((reciter) => reciter.id === id);
}

/** A whole-surah recording with its verse and word timings. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reciter: string; surah: string }> },
): Promise<Response> {
  const raw = await params;
  const surah = parseRouteInt(raw.surah, 1, SURAH_COUNT);
  const reciter = parseRouteInt(raw.reciter, 1, Number.MAX_SAFE_INTEGER);
  if (surah === null || reciter === null) notFound();
  try {
    if (!isReciterShown(reciter) || !(await isChapterReciter(reciter))) notFound();
    const audio = await getChapterAudio(reciter, surah);
    return Response.json(audio, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    // Nothing on this route is cached by Next, so returning the failure is safe.
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
