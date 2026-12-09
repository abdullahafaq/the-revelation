import 'server-only';
import { z } from 'zod';
import { authEndpoints, USER_SCOPES } from './config.ts';
import { codeChallenge, randomToken, seal, unseal } from './crypto.ts';
import { cookieFrom } from './request.ts';

const LOGIN_COOKIE = 'rv_login';
const FLASH_COOKIE = 'rv_flash';
const LOGIN_LIFETIME_MS = 10 * 60_000;
const FLASH_MAX_AGE_S = 60;
const CALLBACK_PATH = '/callback';

const loginSchema = z.object({
  state: z.string().min(1),
  nonce: z.string().min(1),
  verifier: z.string().min(1),
  next: z.string(),
});

/** What `/api/auth/login` remembers for `/callback`, sealed in `rv_login`. */
export type PendingLogin = z.infer<typeof loginSchema>;

function secureFlag(secure: boolean): string {
  return secure ? '; Secure' : '';
}

export function redirectUri(origin: string): string {
  return `${origin}${CALLBACK_PATH}`;
}

/**
 * A fresh state, nonce and PKCE verifier, the authorize URL that carries their public halves, and
 * the sealed `rv_login` cookie that keeps the rest for `/callback`.
 */
export async function startLogin(input: {
  origin: string;
  next: string;
  clientId: string;
  secret: string;
  secure: boolean;
}): Promise<{ location: string; cookie: string }> {
  const pending: PendingLogin = {
    state: randomToken(),
    nonce: randomToken(),
    verifier: randomToken(),
    next: input.next,
  };
  const exp = Date.now() + LOGIN_LIFETIME_MS;
  const sealed = await seal({ ...pending, exp }, input.secret, 'login');

  const url = new URL(authEndpoints().authorize);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: input.clientId,
    redirect_uri: redirectUri(input.origin),
    scope: USER_SCOPES,
    state: pending.state,
    nonce: pending.nonce,
    code_challenge: await codeChallenge(pending.verifier),
    code_challenge_method: 'S256',
  }).toString();

  return {
    location: url.toString(),
    cookie: `${LOGIN_COOKIE}=${sealed}; Path=${CALLBACK_PATH}; Max-Age=${LOGIN_LIFETIME_MS / 1000}; HttpOnly; SameSite=Lax${secureFlag(input.secure)}`,
  };
}

/** No `rv_login` at all means no sign-in is in flight, as on a reload of `/callback` after one finished. */
export function hasLoginCookie(request: Request): boolean {
  return cookieFrom(request, LOGIN_COOKIE) !== undefined;
}

/** A missing, tampered or expired `rv_login` reads as null. */
export function readLogin(request: Request, secret: string): Promise<PendingLogin | null> {
  return unseal(cookieFrom(request, LOGIN_COOKIE), secret, 'login', loginSchema);
}

export function clearLoginCookie(secure: boolean): string {
  return `${LOGIN_COOKIE}=; Path=${CALLBACK_PATH}; Max-Age=0; HttpOnly; SameSite=Lax${secureFlag(secure)}`;
}

/** Readable by the client on purpose: `AccountProvider` shows the toast and clears it. It holds no data. */
export function flashCookie(result: 'signed-in' | 'failed', secure: boolean): string {
  return `${FLASH_COOKIE}=${result}; Path=/; Max-Age=${FLASH_MAX_AGE_S}; SameSite=Lax${secureFlag(secure)}`;
}
