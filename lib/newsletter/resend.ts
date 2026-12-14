import 'server-only';

const CONTACTS = 'https://api.resend.com/contacts';
const TIMEOUT_MS = 8000;
/** Resend's answer when the address is already a contact. */
const ALREADY_THERE = 409;

type Added = 'ok' | 'failed';

/**
 * Adds the address to our Resend contacts, where updates are written and sent. A repeat signup counts as
 * added, so the answer never says who is already on the list. `unsubscribed` is left out on purpose: a
 * stranger typing someone's address must not undo that person's choice to leave.
 */
export async function addSubscriber(email: string, apiKey: string): Promise<Added> {
  try {
    const response = await fetch(CONTACTS, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'the-revelation',
      },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok || response.status === ALREADY_THERE) return 'ok';
    // The status only: the body may repeat the address.
    console.error(`newsletter: Resend answered ${response.status}`);
  } catch {
    console.error('newsletter: Resend unreachable');
  }
  return 'failed';
}
