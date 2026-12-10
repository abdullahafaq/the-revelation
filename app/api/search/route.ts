import { z } from 'zod';
import { QfError } from '@/lib/qf/errors';
import { MAX_WORD_RESULTS_API } from '@/lib/search/qf-results';
import { searchQuerySchema } from '@/lib/search/query';
import { searchQuranWords } from '@/lib/search/search-words';

// Never in KV: unbounded queries would blow the KV write budget. Short public cache per query only.
export const dynamic = 'force-dynamic';

const QUERY_CACHE = 'public, max-age=300';
const limitSchema = z.coerce
  .number()
  .int()
  .min(1)
  .transform((n) => Math.min(MAX_WORD_RESULTS_API, n));

/** Word search in the Quran translation through QF Search API, hydrated with the site's translation. */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const parsed = searchQuerySchema.safeParse(params.get('q') ?? '');
  if (!parsed.success) {
    return Response.json({ error: 'bad_request' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  const rawLimit = params.get('limit');
  let limit = MAX_WORD_RESULTS_API;
  if (rawLimit !== null) {
    const parsedLimit = limitSchema.safeParse(rawLimit);
    if (!parsedLimit.success) {
      return Response.json(
        { error: 'bad_request' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    limit = parsedLimit.data;
  }

  try {
    const { matches, surahs, partial } = await searchQuranWords(parsed.data, {
      limit,
      signal: request.signal,
    });
    return Response.json(
      { results: matches, surahs },
      { headers: { 'Cache-Control': partial ? 'no-store' : QUERY_CACHE } },
    );
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
