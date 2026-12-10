import { z } from 'zod';
import { getSite } from '@/lib/content/site';
import { search } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { filterAyahSearchResults, MAX_WORD_RESULTS_API } from '@/lib/search/qf-results';
import { MAX_SEARCH_QUERY } from '@/lib/search/query';

// Never in KV: unbounded queries would blow the KV write budget. Short public cache per query only.
export const dynamic = 'force-dynamic';

const QUERY_CACHE = 'public, max-age=300';
const querySchema = z.string().trim().min(1).max(MAX_SEARCH_QUERY);

/** Word search in the Quran translation through QF Search API. */
export async function GET(request: Request): Promise<Response> {
  const raw = new URL(request.url).searchParams.get('q') ?? '';
  const parsed = querySchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: 'bad_request' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const rawResults = await search(parsed.data, { translationId: getSite().quran.translationId });
    const results = filterAyahSearchResults(rawResults, MAX_WORD_RESULTS_API);
    return Response.json({ results }, { headers: { 'Cache-Control': QUERY_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
