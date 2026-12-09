import 'server-only';
import { QfError } from '../qf/errors.ts';
import { isAllowedWrite, isSecure, NO_STORE } from './request.ts';
import { freshSession, readSession, type Session, sessionCookie } from './session.ts';
import { timeZoneFrom } from './time-zone.ts';
import { AuthError } from './tokens.ts';

/** `/api/auth/me` refreshes at 5 minutes, so this rarely has to (D-038). */
const REFRESH_MARGIN_MS = 60_000;
const READS = new Set(['GET', 'HEAD']);

type Handler = (token: string, timeZone: string) => Promise<Response>;

function json(body: object, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': NO_STORE } });
}

/** The handler's answer, never cached, carrying the rotated session if this request refreshed. */
function finish(response: Response, cookie: string | null): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', NO_STORE);
  if (cookie) headers.append('Set-Cookie', cookie);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** The session's access token, refreshed if it has under a minute left; or the refusal to send. */
async function accessFor(
  request: Request,
): Promise<{ session: Session; cookie: string | null } | { refusal: Response }> {
  let session: Session | null;
  try {
    session = await readSession(request);
  } catch {
    return { refusal: json({ error: 'unavailable' }, 503) };
  }
  if (!session) return { refusal: json({ error: 'signed_out' }, 401) };

  const now = Date.now();
  try {
    const fresh = await freshSession(session, now, REFRESH_MARGIN_MS);
    if (!fresh.refreshed) return { session, cookie: null };
    return { session: fresh.session, cookie: await sessionCookie(fresh.session, isSecure(request), now) };
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    // The cookie stays: another tab may already hold the rotated refresh token (D-038).
    if (error.kind === 'invalid_grant') return { refusal: json({ error: 'refresh_failed' }, 401) };
    // QF being down is not a sign-out: the current access token is good until it expires.
    if (session.atExp <= now) return { refusal: json({ error: 'upstream' }, 502) };
    return { session, cookie: null };
  }
}

/**
 * Runs one `/api/user/*` request for the signed-in reader: the write rule, the session, the refresh
 * rule, and QF's failures mapped to what the store acts on. Every answer is `private, no-store`, and
 * a rotated session rides on every answer after a refresh, even an error: the old refresh token is
 * dead by then.
 */
export async function withUser(request: Request, handler: Handler): Promise<Response> {
  if (!READS.has(request.method) && !isAllowedWrite(request)) return json({ error: 'forbidden' }, 403);

  const access = await accessFor(request);
  if ('refusal' in access) return access.refusal;

  let response: Response;
  try {
    response = await handler(access.session.at, timeZoneFrom(request.headers.get('x-timezone')));
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    // A revoked token: the store treats it as a failed refresh and signs out after one retry.
    if (error.kind === 'auth') response = json({ error: 'refresh_failed' }, 401);
    else {
      console.error('[user] QF call failed', { kind: error.kind, status: error.status, path: error.path });
      response = json({ error: 'upstream' }, 502);
    }
  }
  return finish(response, access.cookie);
}
