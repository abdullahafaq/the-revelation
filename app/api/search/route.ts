import { QfError } from '@/lib/qf/errors';
import { MAX_WORD_RESULTS_API } from '@/lib/search/qf-results';
import { searchQuerySchema } from '@/lib/search/query';
import { searchQuranWords } from '@/lib/search/search-words';

// Never in KV: unbounded queries would blow the KV write budget. Short public cache per query only.
export const dynamic = 'force-dynamic';

const QUERY_CACHE = 'public, max-age=300';

/** Word search in the Quran translation through QF Search API, hydrated with the site's translation. */
export async function GET(request: Request): Promise<Response> {
  const raw = new URL(request.url).searchParams.get('q') ?? '';
  const parsed = searchQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: 'bad_request' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const results = await searchQuranWords(parsed.data, MAX_WORD_RESULTS_API);
    return Response.json({ results }, { headers: { 'Cache-Control': QUERY_CACHE } });
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
