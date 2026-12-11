import { notFound } from 'next/navigation';
import { getFootnote } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { parseRouteInt } from '@/lib/quran/route-params';

export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

/** One QF translation footnote by numeric id, sanitised to plain text (D-140). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const parsed = parseRouteInt(id, 1, 100_000_000);
  if (parsed === null) notFound();

  try {
    const footnote = await getFootnote(parsed);
    return Response.json(footnote, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
