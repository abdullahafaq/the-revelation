import { withUser } from '@/lib/auth/with-user';
import { preferences } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** The reader's Quran ID theme and reading order. Read-only. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token) => Response.json({ preferences: await preferences(token) }));
}
