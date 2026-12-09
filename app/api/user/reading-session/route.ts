import { readJsonBody } from '@/lib/auth/json-body';
import { positionBody } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { latestSession, saveReadingSession } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** Where the reader last was, for Continue. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token) => Response.json({ session: await latestSession(token) }));
}

export function POST(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const body = await readJsonBody(request, positionBody);
    if (!body.ok) return body.response;
    await saveReadingSession(token, body.data.surah, body.data.ayah);
    return new Response(null, { status: 204 });
  });
}
