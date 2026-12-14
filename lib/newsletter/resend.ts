import 'server-only';

const API = 'https://api.resend.com';
const TIMEOUT_MS = 8000;
/** Resend's answer when the address is already a contact. */
const ALREADY_THERE = 409;
const NOT_FOUND = 404;

interface Message {
  from: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
}

const contact = (email: string) => `/contacts/${encodeURIComponent(email)}`;

/** The response, or null when Resend can't be reached. Failures log what and the status, never the address. */
async function call(
  what: string,
  [method, path]: ['GET' | 'POST' | 'PATCH', string],
  apiKey: string,
  body?: unknown,
): Promise<Response | null> {
  try {
    return await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'the-revelation',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    console.error(`newsletter: ${what}, Resend unreachable`);
    return null;
  }
}

/**
 * Adds the address to our Resend contacts, where updates are written and sent. `isNew` is true only when
 * Resend says it wasn't there, so nobody can be sent the welcome twice. `unsubscribed` is left out on
 * purpose: a stranger typing someone's address must not undo that person's choice to leave.
 */
export async function addSubscriber(
  email: string,
  apiKey: string,
): Promise<{ added: boolean; isNew: boolean }> {
  const known = await call('look up', ['GET', contact(email)], apiKey);
  const isNew = known?.status === NOT_FOUND;
  const response = await call('add', ['POST', '/contacts'], apiKey, { email });
  const added = response !== null && (response.ok || response.status === ALREADY_THERE);
  if (response && !added) console.error(`newsletter: add, Resend answered ${response.status}`);
  return { added, isNew: added && isNew };
}

/** Best effort: someone who signed up stays on the list even if their welcome can't be sent. */
export async function sendEmail(to: string, message: Message, apiKey: string): Promise<void> {
  const { replyTo, ...rest } = message;
  const response = await call('send', ['POST', '/emails'], apiKey, { ...rest, to: [to], reply_to: replyTo });
  if (response && !response.ok) console.error(`newsletter: send, Resend answered ${response.status}`);
}

/** Marks the contact as unsubscribed, so no update reaches it. True when that held, or there was nobody to remove. */
export async function unsubscribe(email: string, apiKey: string): Promise<boolean> {
  const response = await call('unsubscribe', ['PATCH', contact(email)], apiKey, { unsubscribed: true });
  if (response && (response.ok || response.status === NOT_FOUND)) return true;
  if (response) console.error(`newsletter: unsubscribe, Resend answered ${response.status}`);
  return false;
}
