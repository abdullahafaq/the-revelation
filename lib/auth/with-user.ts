import 'server-only';
import { QfError } from '../qf/errors.ts';
import { refreshedSession } from './refresh.ts';
import { isAllowedWrite, NO_STORE } from './request.ts';
import { timeZoneFrom } from './time-zone.ts';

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

/** QF's failures mapped to what the store acts on; anything else is our fault, logged by name only. */
function failure(error: unknown): Response {
  // A revoked token: the store treats it as a failed refresh and signs out after one retry.
  if (error instanceof QfError && error.kind === 'auth') return json({ error: 'refresh_failed' }, 401);
  // A session from before the reader granted a newer scope (folders): signing in again fixes it.
  if (error instanceof QfError && error.kind === 'forbidden') return json({ error: 'needs_consent' }, 403);
  if (error instanceof QfError) {
    const where = { kind: error.kind, status: error.status, path: error.path };
    // Where a QF body broke its schema, paths and codes only, so a live check can say what changed.
    const showIssues = process.env.NODE_ENV !== 'production' && error.issues.length > 0;
    console.error('[user] QF call failed', showIssues ? { ...where, issues: error.issues } : where);
    return json({ error: 'upstream' }, 502);
  }
  console.error('[auth] user request failed', error instanceof Error ? error.name : typeof error);
  return json({ error: 'internal' }, 500);
}

/**
 * Runs one `/api/user/*` request for the signed-in reader: the write rule, the session and the
 * refresh rule. Every answer is `private, no-store`, and a rotated session rides on every answer
 * after a refresh, errors included: the old refresh token is dead by then.
 */
export async function withUser(request: Request, handler: Handler): Promise<Response> {
  if (!READS.has(request.method) && !isAllowedWrite(request)) return json({ error: 'forbidden' }, 403);

  const access = await refreshedSession(request, REFRESH_MARGIN_MS);
  if ('signedIn' in access) return json({ error: 'signed_out' }, 401);
  if ('refused' in access) return json({ error: access.refused.error }, access.refused.status);

  let response: Response;
  try {
    response = await handler(access.session.at, timeZoneFrom(request.headers.get('x-timezone')));
  } catch (error) {
    response = failure(error);
  }
  return finish(response, access.cookie);
}
