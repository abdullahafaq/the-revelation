import { QfError } from '@/lib/qf/errors';
import { loadSearchChapters } from '@/lib/search/load-chapters';

// Never in KV; cached in the browser for a day like /api/verses (D-039).
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

/** Surah names, Arabic names and meanings from QF Content API for instant palette matching. */
export async function GET(): Promise<Response> {
  try {
    const chapters = await loadSearchChapters();
    return Response.json({ chapters }, { headers: { 'Cache-Control': BROWSER_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
