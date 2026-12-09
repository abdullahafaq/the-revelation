import { withUser } from '@/lib/auth/with-user';
import { allNotes } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** Every note we can show, for the sync check. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token) => Response.json({ notes: await allNotes(token) }));
}
