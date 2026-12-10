import { authEndpoints } from '@/lib/auth/config';
import { safeEqual } from '@/lib/auth/crypto';
import { sessionSecret } from '@/lib/auth/env';
import { verifyIdToken } from '@/lib/auth/id-token';
import { loadJwks } from '@/lib/auth/jwks';
import {
  clearLoginCookie,
  flashCookie,
  hasLoginCookie,
  type PendingLogin,
  readLogin,
  redirectUri,
} from '@/lib/auth/login';
import { isSecure, NO_STORE, safeNext } from '@/lib/auth/request';
import { sessionCookie, sessionFromTokens } from '@/lib/auth/session';
import { AuthError, exchangeCode } from '@/lib/auth/tokens';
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

/** Only what can't carry the code, a token or a cookie: never an error's message. */
function safeFields(error: unknown): object | string {
  if (error instanceof AuthError) return { kind: error.kind, status: error.status };
  return error instanceof Error ? error.name : typeof error;
}

function redirect(origin: string, next: string, cookies: string[]): Response {
  // safeNext again on a sealed value, and origin + path rather than resolving next as a URL, so a
  // path can never name another host.
  const headers = new Headers({
    Location: new URL(`${origin}${safeNext(next)}`).toString(),
    'Cache-Control': NO_STORE,
    'X-Robots-Tag': 'noindex, nofollow',
  });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 302, headers });
}

/**
 * Where Quran ID sends the reader back. Every sign-in in flight lands on a page of ours with
 * `rv_flash` set, and the code goes no further than this handler.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const secure = isSecure(request);
  // Nothing in flight (a reload or Back after signing in): no flash, so a signed-in reader isn't told it failed.
  if (!hasLoginCookie(request)) return redirect(url.origin, FALLBACK_NEXT, []);

  let next = FALLBACK_NEXT;
  let session: string | null = null;
  try {
    const login = await readLogin(request, await sessionSecret());
    if (login) {
      next = login.next;
      session = await completeSignIn(request, url, login);
    }
  } catch (error) {
    // QF down, a refused code or a missing setting all land as a failed sign-in.
    console.error('[auth] callback failed', safeFields(error));
  }
  const cookies = [clearLoginCookie(secure)];
  if (session) cookies.push(session);
  cookies.push(flashCookie(session ? 'signed-in' : 'failed', secure));
  return redirect(url.origin, next, cookies);
}
