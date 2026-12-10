import { readJsonBody } from '@/lib/auth/json-body';
import { NO_STORE } from '@/lib/auth/request';
import { goalBody } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { QfError } from '@/lib/qf/errors';
import { deleteQuranGoal, findQuranGoalId, saveQuranGoal } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

const hasGoal = (value: boolean): Response => Response.json({ hasGoal: value });

/** Whether Quran ID holds a goal for the reader. The goal's id stays on the server. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token, timeZone) =>
    hasGoal((await findQuranGoalId(token, timeZone)) !== null),
  );
}

export function PUT(request: Request): Promise<Response> {
  return withUser(request, async (token, timeZone) => {
    const body = await readJsonBody(request, goalBody);
    if (!body.ok) return body.response;
    try {
      await saveQuranGoal(token, timeZone, body.data);
    } catch (error) {
      // Not an outage: QF holds a goal we can't find, so the reader's choice didn't land.
      if (error instanceof QfError && error.kind === 'goal_conflict')
        return Response.json(
          { error: 'goal_conflict' },
          { status: 409, headers: { 'Cache-Control': NO_STORE } },
        );
      throw error;
    }
    return hasGoal(true);
  });
}

export function DELETE(request: Request): Promise<Response> {
  return withUser(request, async (token, timeZone) => {
    await deleteQuranGoal(token, timeZone);
    return hasGoal(false);
  });
}
