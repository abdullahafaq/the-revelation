import { parseDayRange } from '@/lib/auth/day-range';
import { badRequest } from '@/lib/auth/json-body';
import { withUser } from '@/lib/auth/with-user';
import { activityDays } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** The reader's days of reading between `?from=` and `?to=` (YYYY-MM-DD, at most 366 days). Read-only. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token, timeZone) => {
    const params = new URL(request.url).searchParams;
    const range = parseDayRange(params.get('from'), params.get('to'));
    if (!range) return badRequest();
    return Response.json({ days: await activityDays(token, range.from, range.to, timeZone) });
  });
}
