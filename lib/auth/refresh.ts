import 'server-only';
import { isSecure } from './request.ts';
import { freshSession, readSession, type Session, sessionCookie } from './session.ts';
import { AuthError } from './tokens.ts';

type Refusal =
  | { status: 503; error: 'unavailable' }
  | { status: 401; error: 'refresh_failed' }
  | { status: 502; error: 'upstream' }
  | { status: 500; error: 'internal' };

/** `cookie` is the rotated session's `Set-Cookie`, when this request refreshed; it must reach the browser. */
type Access = { signedIn: false } | { refused: Refusal } | { session: Session; cookie: string | null };

/**
 * The one refresh rule (D-038) for `/api/auth/me` and `/api/user/*`: the session, refreshed at QF
 * when its access token has under `marginMs` left. A refused refresh is `refresh_failed` and leaves
 * the cookie alone, since another tab may already hold the rotated refresh token. QF being down is
 * not a sign-out: the current access token is used until it expires, then it's `upstream`.
 */
export async function refreshedSession(request: Request, marginMs: number): Promise<Access> {
  let session: Session | null;
  try {
    session = await readSession(request);
  } catch {
    return { refused: { status: 503, error: 'unavailable' } };
  }
  if (!session) return { signedIn: false };

  const now = Date.now();
  try {
    const fresh = await freshSession(session, now, marginMs);
    if (!fresh.refreshed) return { session, cookie: null };
    return { session: fresh.session, cookie: await sessionCookie(fresh.session, isSecure(request), now) };
  } catch (error) {
    if (!(error instanceof AuthError)) {
      console.error('[auth] session refresh failed', error instanceof Error ? error.name : typeof error);
      return { refused: { status: 500, error: 'internal' } };
    }
    if (error.kind === 'invalid_grant') return { refused: { status: 401, error: 'refresh_failed' } };
    if (session.atExp <= now) return { refused: { status: 502, error: 'upstream' } };
    return { session, cookie: null };
  }
}
