import 'server-only';
import { base64url } from './crypto.ts';

const ACCOUNT_KEY_LENGTH = 16;

/**
 * A stable, opaque key per Quran ID account, so the browser can remember "offered once" per account
 * without ever holding the `sub`.
 */
export async function accountKey(sub: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sub));
  return base64url(new Uint8Array(digest)).slice(0, ACCOUNT_KEY_LENGTH);
}
