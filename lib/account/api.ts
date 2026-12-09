import { z } from 'zod';

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

type Me =
  | { status: 'signed-in'; firstName: string | null; account: string }
  | { status: 'signed-out' }
  /** The session could not be refreshed: signed out, and the reader is told why. */
  | { status: 'expired' };

const meAnswer = z.union([
  z.object({ signedIn: z.literal(false) }),
  z.object({ signedIn: z.literal(true), firstName: z.string().nullable(), account: z.string().min(1) }),
]);
const refusal = z.object({ error: z.literal('refresh_failed') });

const defaultFetch: Fetch = (input, init) => fetch(input, init);

async function body(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** Long enough for another tab's refresh to land its rotated cookie, as in the progress store (D-038). */
const RETRY_AFTER_REFRESH_MS = 500;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function askMe(send: Fetch): Promise<Me> {
  let response: Response;
  try {
    response = await send('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' });
  } catch {
    return { status: 'signed-out' };
  }
  const answer = await body(response);
  if (response.status === 401 && refusal.safeParse(answer).success) return { status: 'expired' };
  const parsed = response.ok ? meAnswer.safeParse(answer) : null;
  if (!parsed?.success || !parsed.data.signedIn) return { status: 'signed-out' };
  return { status: 'signed-in', firstName: parsed.data.firstName, account: parsed.data.account };
}

/**
 * Who is signed in. Anything but a clear answer (QF down, our error, no network) reads as signed out.
 * A refused refresh is asked again once: tabs loading together refresh with the same token, and the
 * loser's refusal only means the winner's rotated cookie is now in the jar. Signing out on the first
 * one would revoke the token the winner just got.
 */
export async function fetchMe(send: Fetch = defaultFetch): Promise<Me> {
  const first = await askMe(send);
  if (first.status !== 'expired') return first;
  await wait(RETRY_AFTER_REFRESH_MS);
  return askMe(send);
}

/** Clears the session cookie and revokes the refresh token at QF. Rejects if the server refused. */
export async function logout(send: Fetch = defaultFetch): Promise<void> {
  const response = await send('/api/auth/logout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    cache: 'no-store',
    credentials: 'same-origin',
  });
  if (!response.ok) throw new Error(`Sign-out failed (${response.status})`);
}
