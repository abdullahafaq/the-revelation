import { isJsonWrite, isSameOrigin, isSecure, NO_STORE } from '@/lib/auth/request';
import { clearSessionCookie, readSession } from '@/lib/auth/session';
import { revokeToken } from '@/lib/auth/tokens';

export const dynamic = 'force-dynamic';

function refuse(status: 403 | 415): Response {
  const error = status === 403 ? 'forbidden' : 'unsupported_media_type';
  return Response.json({ error }, { status, headers: { 'Cache-Control': NO_STORE } });
}

/**
 * Signs out of this site (not of Quran ID itself). POST with JSON from our own origin only, so another
 * site can't sign a reader out. Revoking at QF is best effort: the cookie is cleared either way.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return refuse(403);
  if (!isJsonWrite(request)) return refuse(415);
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
