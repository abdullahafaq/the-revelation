import { withUser } from '@/lib/auth/with-user';
import { todaysGoal } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** Today's plan for the reader's Quran ID goal, in their time zone. Read-only. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token, timeZone) =>
    Response.json({ goal: await todaysGoal(token, timeZone) }),
  );
}
