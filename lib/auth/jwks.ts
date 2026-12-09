import 'server-only';
import { z } from 'zod';
import { authEndpoints } from './config.ts';
import { AuthError } from './tokens.ts';

const JWKS_TIMEOUT_MS = 8000;

const jwksSchema = z.object({ keys: z.array(z.looseObject({ kty: z.string() })) });

/**
 * QF's signing keys, fetched for each verification so a rotated key is picked up at once. Any
 * failure rejects as QF being down, so the callback can tell it from a bad ID token.
 */
export async function loadJwks(): Promise<JsonWebKey[]> {
  const url = authEndpoints().jwks;
  const path = new URL(url).pathname;
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(JWKS_TIMEOUT_MS) });
  } catch {
    throw new AuthError('upstream', path);
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new AuthError('upstream', path, response.status);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AuthError('upstream', path, response.status);
  }
  const parsed = jwksSchema.safeParse(body);
  if (!parsed.success) throw new AuthError('upstream', path, response.status);
  return parsed.data.keys;
}
