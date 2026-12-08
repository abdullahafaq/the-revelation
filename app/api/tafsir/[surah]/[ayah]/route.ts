import { notFound } from 'next/navigation';
import { getSite } from '@/lib/content/site';
import { getTafsir } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import type { Tafsir } from '@/lib/qf/types';
import { parseAyahParams } from '@/lib/quran/ayah-params';

// Never in KV: 6,236 ayahs would spend the free tier's daily writes (D-031).
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

/** Some ayahs have no commentary in the chosen tafsir; the sheet shows that as an empty state. */
const NO_COMMENTARY: Tafsir = { resourceName: '', verseKeys: [], paragraphs: [] };

/** The tafsir passage that covers one ayah. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ surah: string; ayah: string }> },
): Promise<Response> {
  const raw = await params;
  const parsed = parseAyahParams(raw.surah, raw.ayah);
  if (parsed === null) notFound();
  try {
    const tafsir = await getTafsir(`${parsed.surah}:${parsed.ayah}`, getSite().quran.tafsirId);
    return Response.json(tafsir, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    if (error.kind === 'not_found') {
      return Response.json(NO_COMMENTARY, { headers: { 'Cache-Control': BROWSER_CACHE } });
    }
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
