import 'server-only';
import { z } from 'zod';
import { fromBase64url, safeEqual } from './crypto.ts';

const SKEW_MS = 60_000;
/** A name is shown in a small badge and kept in the cookie, so a long one can't bloat either. */
const FIRST_NAME_MAX = 64;
const ALGORITHM = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;

// A `crit` header names extensions we'd have to understand, so it is refused (RFC 7515 §4.1.11).
const headerSchema = z.object({
  alg: z.literal('RS256'),
  kid: z.string().min(1),
  crit: z.never().optional(),
});

const claimsSchema = z.object({
  sub: z.string().min(1),
  iss: z.string(),
  aud: z.union([z.string(), z.array(z.string())]),
  azp: z.string().optional(),
  exp: z.number(),
  nbf: z.number().optional(),
  nonce: z.string(),
  first_name: z.string().nullish(),
});

interface IdClaims {
  sub: string;
  firstName: string | null;
}

interface VerifyOptions {
  clientId: string;
  nonce: string;
  issuers: string[];
  jwks: () => Promise<JsonWebKey[]>;
  now?: number;
}

const decoder = new TextDecoder();

function decodeJson(segment: string): unknown {
  return JSON.parse(decoder.decode(fromBase64url(segment)));
}

function withoutTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function keyFor(keys: JsonWebKey[], kid: string): JsonWebKey | undefined {
  return keys.find((key) => (key as { kid?: unknown }).kid === kid && key.kty === 'RSA');
}

async function signatureValid(jwk: JsonWebKey, input: string, signature: string): Promise<boolean> {
  const { n, e } = jwk;
  if (!n || !e) return false;
  // Only the public parts, so a key's own `key_ops` or `alg` can't widen or break the import.
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n, e }, ALGORITHM, false, ['verify']);
  return crypto.subtle.verify(ALGORITHM, key, fromBase64url(signature), new TextEncoder().encode(input));
}

/**
 * Checks a Quran ID ID token by hand with Web Crypto: an RS256 signature by the JWKS key its `kid`
 * names, then `iss`, `aud`, `exp` and `nbf` (60 s skew each) and `nonce`. Keeps only `sub` and the
 * first name, trimmed and capped at 64 characters.
 * An invalid token reads as null; a failing `jwks` loader rejects, so callers can tell QF being
 * down from a bad token.
 */
export async function verifyIdToken(jwt: string, options: VerifyOptions): Promise<IdClaims | null> {
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  const [headerPart = '', payloadPart = '', signaturePart = ''] = parts;

  let header: z.infer<typeof headerSchema>;
  let claims: z.infer<typeof claimsSchema>;
  try {
    const parsedHeader = headerSchema.safeParse(decodeJson(headerPart));
    const parsedClaims = claimsSchema.safeParse(decodeJson(payloadPart));
    if (!parsedHeader.success || !parsedClaims.success) return null;
    header = parsedHeader.data;
    claims = parsedClaims.data;
  } catch {
    return null;
  }

  const jwk = keyFor(await options.jwks(), header.kid);
  if (!jwk) return null;
  try {
    if (!(await signatureValid(jwk, `${headerPart}.${payloadPart}`, signaturePart))) return null;
  } catch {
    return null;
  }

  const issuers = options.issuers.map(withoutTrailingSlash);
  if (!issuers.includes(withoutTrailingSlash(claims.iss))) return null;
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(options.clientId)) return null;
  if (claims.azp !== undefined && claims.azp !== options.clientId) return null;
  const now = options.now ?? Date.now();
  if (claims.exp * 1000 + SKEW_MS <= now) return null;
  if (claims.nbf !== undefined && claims.nbf * 1000 - SKEW_MS > now) return null;
  if (!safeEqual(claims.nonce, options.nonce)) return null;

  const firstName = claims.first_name?.trim().slice(0, FIRST_NAME_MAX) || null;
  return { sub: claims.sub, firstName };
}
