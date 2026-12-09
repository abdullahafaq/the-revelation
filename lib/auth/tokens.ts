import 'server-only';
import { z } from 'zod';
import { qfCredentials } from '../qf/env.ts';
import { authEndpoints } from './config.ts';

const TOKEN_TIMEOUT_MS = 8000;
const REVOKE_TIMEOUT_MS = 3000;

type AuthErrorKind = 'invalid_grant' | 'upstream' | 'parse';

/**
 * Every failure from the token client. The message names the kind, path and status only: never a
 * token, a code or a response body (SECURITY.md rule 2).
 */
export class AuthError extends Error {
  readonly kind: AuthErrorKind;
  readonly status: number | undefined;

  constructor(kind: AuthErrorKind, path: string, status?: number) {
    super(`Quran ID ${kind}${status ? ` (${status})` : ''} on ${path}`);
    this.name = 'AuthError';
    this.kind = kind;
    this.status = status;
  }
}

export interface TokenSet {
  accessToken: string;
  /** Seconds. */
  expiresIn: number;
  /** Only with `offline_access`. QF rotates it: each refresh returns a new one and the old one dies. */
  refreshToken: string | null;
  /** Only on the code exchange. */
  idToken: string | null;
  scope: string;
}

const tokenResponse = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  scope: z.string().optional(),
  refresh_token: z.string().min(1).optional(),
  id_token: z.string().min(1).optional(),
});

const errorResponse = z.object({ error: z.string() });

async function post(url: string, form: Record<string, string>, timeoutMs: number): Promise<Response> {
  const { clientId, clientSecret } = await qfCredentials();
  const path = new URL(url).pathname;
  try {
    return await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new AuthError('upstream', path);
  }
}

/**
 * The body as JSON, or undefined if it isn't JSON. The 8 s timeout also covers reading the body, so
 * a timeout or dropped connection mid-body is QF's failure, not a malformed answer.
 */
async function bodyJson(response: Response, path: string): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new AuthError('upstream', path, response.status);
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** An OAuth error body is read only for its `error` code, which is safe to branch on. */
async function failure(response: Response, path: string): Promise<AuthError> {
  if (response.status === 400 || response.status === 401) {
    const body = await bodyJson(response, path).catch((error: unknown) => error);
    if (body instanceof AuthError) return body;
    const parsed = errorResponse.safeParse(body);
    if (parsed.success && parsed.data.error === 'invalid_grant') {
      return new AuthError('invalid_grant', path, response.status);
    }
  } else {
    // An unread body holds one of the Worker's few outgoing connections open.
    await response.body?.cancel();
  }
  return new AuthError('upstream', path, response.status);
}

async function tokenRequest(form: Record<string, string>): Promise<TokenSet> {
  const url = authEndpoints().token;
  const path = new URL(url).pathname;
  const response = await post(url, form, TOKEN_TIMEOUT_MS);
  if (!response.ok) throw await failure(response, path);
  const parsed = tokenResponse.safeParse(await bodyJson(response, path));
  if (!parsed.success) throw new AuthError('parse', path, response.status);
  return {
    accessToken: parsed.data.access_token,
    expiresIn: parsed.data.expires_in,
    refreshToken: parsed.data.refresh_token ?? null,
    idToken: parsed.data.id_token ?? null,
    scope: parsed.data.scope ?? '',
  };
}

export function exchangeCode(input: {
  code: string;
  verifier: string;
  redirectUri: string;
}): Promise<TokenSet> {
  return tokenRequest({
    grant_type: 'authorization_code',
    code: input.code,
    redirect_uri: input.redirectUri,
    code_verifier: input.verifier,
  });
}

/** One request per call, never a shared pending promise (D-038). */
export function refreshTokens(refreshToken: string): Promise<TokenSet> {
  return tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken });
}

export async function revokeToken(refreshToken: string): Promise<void> {
  const url = authEndpoints().revoke;
  const response = await post(
    url,
    { token: refreshToken, token_type_hint: 'refresh_token' },
    REVOKE_TIMEOUT_MS,
  );
  await response.body?.cancel();
  if (!response.ok) throw new AuthError('upstream', new URL(url).pathname, response.status);
}
