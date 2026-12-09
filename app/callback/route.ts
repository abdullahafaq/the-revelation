import { authEndpoints } from '@/lib/auth/config';
import { safeEqual } from '@/lib/auth/crypto';
import { sessionSecret } from '@/lib/auth/env';
import { verifyIdToken } from '@/lib/auth/id-token';
import { loadJwks } from '@/lib/auth/jwks';
import { clearLoginCookie, flashCookie, type PendingLogin, readLogin, redirectUri } from '@/lib/auth/login';
import { isSecure, NO_STORE } from '@/lib/auth/request';
import { sessionCookie, sessionFromTokens } from '@/lib/auth/session';
import { exchangeCode } from '@/lib/auth/tokens';
import { qfCredentials } from '@/lib/qf/env';

export const dynamic = 'force-dynamic';

const FALLBACK_NEXT = '/today';

/** The `rv_session` cookie for this sign-in, or null if any check fails. */
async function completeSignIn(request: Request, url: URL, login: PendingLogin): Promise<string | null> {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (url.searchParams.has('error') || !code || !state || !safeEqual(state, login.state)) return null;

  const now = Date.now();
  const tokens = await exchangeCode({ code, verifier: login.verifier, redirectUri: redirectUri(url.origin) });
  if (!tokens.idToken) return null;
  const { clientId } = await qfCredentials();
  const claims = await verifyIdToken(tokens.idToken, {
    clientId,
    nonce: login.nonce,
    issuers: authEndpoints().issuer,
    jwks: loadJwks,
    now,
  });
  if (!claims) return null;
  return sessionCookie(sessionFromTokens(tokens, claims, now), isSecure(request), now);
}

/**
 * Where Quran ID sends the reader back. Every outcome lands on a page of ours with `rv_flash` set,
 * and the code goes no further than this handler.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const secure = isSecure(request);
  let next = FALLBACK_NEXT;
  let session: string | null = null;
  try {
    const login = await readLogin(request, await sessionSecret());
    if (login) {
      next = login.next;
      session = await completeSignIn(request, url, login);
    }
  } catch {
    // QF down, a refused code or a missing setting all land as a failed sign-in. Nothing is logged:
    // the error sits next to the code and tokens (SECURITY.md rule 2).
  }
  const headers = new Headers({ Location: new URL(next, url.origin).toString(), 'Cache-Control': NO_STORE });
  headers.append('Set-Cookie', clearLoginCookie(secure));
  if (session) headers.append('Set-Cookie', session);
  headers.append('Set-Cookie', flashCookie(session ? 'signed-in' : 'failed', secure));
  return new Response(null, { status: 302, headers });
}
