import 'server-only';
import { z } from 'zod';
import { QF_SCOPES, QF_TOKEN_URL } from './config.ts';
import { qfCredentials } from './env.ts';
import { isTimeout, kindForStatus, QfError } from './errors.ts';

/** Ask for a new token this long before the old one expires. */
const REFRESH_EARLY_MS = 5 * 60_000;
const TIMEOUT_MS = 8000;

const tokenResponse = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() });

// Only the settled token is kept between requests, never a pending promise: on Workers a promise
// created by one request can't settle in another, and if that request ends first, every later
// caller in the isolate waits on it forever (D-038).
let cached: { token: string; expiresAt: number } | undefined;

async function requestToken(): Promise<string> {
  const { clientId, clientSecret } = await qfCredentials();
  const path = '/oauth2/token';
  let response: Response;
  try {
    response = await fetch(QF_TOKEN_URL, {
      method: 'POST',
      headers: {
        authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'client_credentials', scope: QF_SCOPES }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    throw new QfError(isTimeout(cause) ? 'timeout' : 'network', path);
  }
  if (!response.ok) {
    // An unread body holds one of the Worker's few outgoing connections open.
    await response.body?.cancel();
    throw new QfError(kindForStatus(response.status), path, response.status);
  }
  const parsed = tokenResponse.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) throw new QfError('parse', path, response.status);
  cached = { token: parsed.data.access_token, expiresAt: Date.now() + parsed.data.expires_in * 1000 };
  return parsed.data.access_token;
}

/** A token request that hangs past its own timeout still settles, so a render never waits forever. */
function withDeadline(promise: Promise<string>): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new QfError('timeout', '/oauth2/token')), TIMEOUT_MS + 1000);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

/**
 * A client-credentials token, cached in memory until about 5 minutes before it expires. Until one
 * is cached, each caller asks QF itself: a burst on a cold isolate costs a few token requests, once.
 */
export async function getToken(): Promise<string> {
  if (cached && Date.now() < cached.expiresAt - REFRESH_EARLY_MS) return cached.token;
  return withDeadline(requestToken());
}

/**
 * After a 401: forget `token` so the next call asks for a fresh one. A token another caller has
 * already replaced it with is kept, so a burst of 401s asks QF once.
 */
export function invalidateToken(token: string): void {
  if (cached?.token === token) cached = undefined;
}
