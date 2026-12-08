import { notFound } from 'next/navigation';
import { QfError } from '@/lib/qf/errors';
import { getReflectFeed } from '@/lib/qf/reflect';
import type { ReflectKind } from '@/lib/qf/types';
import { parseAyahParams } from '@/lib/quran/ayah-params';

// Never in KV: 6,236 ayahs × 2 kinds would spend the free tier's daily writes (D-031).
export const dynamic = 'force-dynamic';

// Shorter than tafsir: community posts change.
const BROWSER_CACHE = 'public, max-age=3600';

function parseKind(value: string): ReflectKind | null {
  return value === 'lessons' || value === 'reflections' ? value : null;
}

/** Community lessons or reflections posted about one ayah. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ surah: string; ayah: string; kind: string }> },
): Promise<Response> {
  const raw = await params;
  const parsed = parseAyahParams(raw.surah, raw.ayah);
  const kind = parseKind(raw.kind);
  if (parsed === null || kind === null) notFound();
  try {
    const feed = await getReflectFeed(parsed.surah, parsed.ayah, kind);
    return Response.json(feed, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
