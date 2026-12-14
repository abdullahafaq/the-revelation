import 'server-only';
import { z } from 'zod';
import { seal, unseal } from '../auth/crypto.ts';

const LIFETIME_MS = 10 * 365 * 24 * 60 * 60 * 1000;
const schema = z.object({ email: z.email(), exp: z.number() });

/** The address, sealed: it never appears in a link or a log, and nobody can make a link for someone else. */
export function unsubscribeToken(email: string, secret: string): Promise<string> {
  return seal({ email, exp: Date.now() + LIFETIME_MS }, secret, 'unsubscribe');
}

export async function emailFromToken(token: string | null, secret: string): Promise<string | null> {
  const payload = await unseal(token ?? undefined, secret, 'unsubscribe', schema);
  return payload?.email ?? null;
}
