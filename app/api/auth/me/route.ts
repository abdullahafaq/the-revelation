import { accountKey } from '@/lib/auth/account';
import { isSecure, NO_STORE } from '@/lib/auth/request';
import { freshSession, readSession, type Session, sessionCookie } from '@/lib/auth/session';
import { AuthError } from '@/lib/auth/tokens';

export const dynamic = 'force-dynamic';

/** `/me` refreshes early so the `/api/user/*` routes rarely have to (D-038). */
const REFRESH_MARGIN_MS = 5 * 60_000;

function json(body: object, init: { status?: number; cookie?: string } = {}): Response {
  const headers = new Headers({ 'Cache-Control': NO_STORE });
  if (init.cookie) headers.append('Set-Cookie', init.cookie);
  return Response.json(body, { status: init.status ?? 200, headers });
}

/**
 * Who is signed in, refreshing the access token when it has under 5 minutes left. A refused refresh
 * is a 401; QF being down keeps the reader signed in until the access token runs out, then is a 502.
 */
export async function GET(request: Request): Promise<Response> {
  let session: Session | null;
  try {
    session = await readSession(request);
  } catch {
    return json({ error: 'unavailable' }, { status: 503 });
  }
  if (!session) return json({ signedIn: false });

  const now = Date.now();
  let fresh: { session: Session; refreshed: boolean };
  try {
    fresh = await freshSession(session, now, REFRESH_MARGIN_MS);
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    // The cookie stays: another tab may already hold the rotated refresh token (D-038).
    if (error.kind === 'invalid_grant') return json({ error: 'refresh_failed' }, { status: 401 });
    // QF being down is not a sign-out: the current access token is good until it expires.
    if (session.atExp <= now) return json({ error: 'upstream' }, { status: 502 });
    fresh = { session, refreshed: false };
  }
  const body = {
    signedIn: true,
    firstName: fresh.session.firstName,
    account: await accountKey(fresh.session.sub),
  };
  if (!fresh.refreshed) return json(body);
  return json(body, { cookie: await sessionCookie(fresh.session, isSecure(request), now) });
}
