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

/** Who is signed in. Anything but a clear answer (QF down, our error, no network) reads as signed out. */
export async function fetchMe(send: Fetch = defaultFetch): Promise<Me> {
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
