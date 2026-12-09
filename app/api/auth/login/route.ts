import { sessionSecret } from '@/lib/auth/env';
import { startLogin } from '@/lib/auth/login';
import { isSecure, NO_STORE, safeNext } from '@/lib/auth/request';
import { qfCredentials } from '@/lib/qf/env';

export const dynamic = 'force-dynamic';

/** Starts Quran ID sign-in: remembers state, nonce and verifier in `rv_login`, then sends the reader to QF. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  let secret: string;
  let clientId: string;
  try {
    secret = await sessionSecret();
    ({ clientId } = await qfCredentials());
  } catch {
    // The thrown message names the missing setting; the reader only needs to know sign-in is off.
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': NO_STORE } });
  }
  const secure = isSecure(request);
  const { location, cookie } = await startLogin({
    origin: url.origin,
    next: safeNext(url.searchParams.get('next')),
    clientId,
    secret,
    secure,
  });
  const headers = new Headers({ Location: location, 'Cache-Control': NO_STORE });
  headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 302, headers });
}
