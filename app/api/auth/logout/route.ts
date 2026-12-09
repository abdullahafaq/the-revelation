import { isAllowedWrite, isSecure, NO_STORE } from '@/lib/auth/request';
import { clearSessionCookie, readSession } from '@/lib/auth/session';
import { revokeToken } from '@/lib/auth/tokens';

export const dynamic = 'force-dynamic';

/**
 * Signs out of this site (not of Quran ID itself). POST with JSON from our own origin only, so another
 * site can't sign a reader out. Revoking at QF is best effort: the cookie is cleared either way.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isAllowedWrite(request)) {
    return Response.json({ error: 'forbidden' }, { status: 403, headers: { 'Cache-Control': NO_STORE } });
  }
  try {
    const session = await readSession(request);
    if (session?.rt) await revokeToken(session.rt);
  } catch {
    // QF down or no SESSION_SECRET: the token dies on its own when it expires.
  }
  const headers = new Headers({ 'Cache-Control': NO_STORE });
  headers.append('Set-Cookie', clearSessionCookie(isSecure(request)));
  return new Response(null, { status: 204, headers });
}
