import { accountKey } from '@/lib/auth/account';
import { refreshedSession } from '@/lib/auth/refresh';
import { NO_STORE } from '@/lib/auth/request';

export const dynamic = 'force-dynamic';

/** `/me` refreshes early so the `/api/user/*` routes rarely have to (D-038). */
const REFRESH_MARGIN_MS = 5 * 60_000;

function json(body: object, init: { status?: number; cookie?: string | null } = {}): Response {
  const headers = new Headers({ 'Cache-Control': NO_STORE });
  if (init.cookie) headers.append('Set-Cookie', init.cookie);
  return Response.json(body, { status: init.status ?? 200, headers });
}

/**
 * Who is signed in, refreshing the access token when it has under 5 minutes left. A refused refresh
 * is a 401; QF being down keeps the reader signed in until the access token runs out, then is a 502.
 */
export async function GET(request: Request): Promise<Response> {
  const access = await refreshedSession(request, REFRESH_MARGIN_MS);
  if ('signedIn' in access) return json({ signedIn: false });
  if ('refused' in access) return json({ error: access.refused.error }, { status: access.refused.status });
  const body = {
    signedIn: true,
    firstName: access.session.firstName,
    account: await accountKey(access.session.sub),
  };
  return json(body, { cookie: access.cookie });
}
