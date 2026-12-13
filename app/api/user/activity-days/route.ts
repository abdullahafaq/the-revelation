import { parseDayRange } from '@/lib/auth/day-range';
import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { activityBody } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { NOT_SAVED } from '@/lib/progress/activity-limits';
import { wasNotSaved } from '@/lib/qf/errors';
import { activityDays, addReadingActivity } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** The reader's days of reading between `?from=` and `?to=` (YYYY-MM-DD, at most 366 days). */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token, timeZone) => {
    const params = new URL(request.url).searchParams;
    const range = parseDayRange(params.get('from'), params.get('to'));
    if (!range) return badRequest();
    return Response.json({ days: await activityDays(token, range.from, range.to, timeZone) });
  });
}

/**
 * Adds reading to today on the account, so it counts on quran.com (D-163). `not_saved` is the only
 * answer the store may send again after: every other failure could already have been counted.
 */
export function POST(request: Request): Promise<Response> {
  return withUser(request, async (token, timeZone) => {
    const body = await readJsonBody(request, activityBody);
    if (!body.ok) return body.response;
    try {
      await addReadingActivity(token, timeZone, body.data);
    } catch (error) {
      if (!wasNotSaved(error)) throw error;
      console.error('[user] QF call failed', { kind: error.kind, status: error.status, path: error.path });
      return Response.json({ error: NOT_SAVED }, { status: 503 });
    }
    return new Response(null, { status: 204 });
  });
}
