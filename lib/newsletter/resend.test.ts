import { afterEach, describe, expect, it, vi } from 'vitest';
import { addSubscriber, sendEmail, unsubscribe } from './resend.ts';

vi.mock('server-only', () => ({}));

const EMAIL = 'a@example.com';

/** Answers the look-up with `known`, and everything else with `rest`. */
function resend(known: number, rest: number) {
  const fetched = vi.fn(async (_url: string, init: RequestInit) => {
    return new Response('{}', { status: init.method === 'GET' ? known : rest });
  });
  vi.stubGlobal('fetch', fetched);
  return fetched;
}

describe('Resend', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('adds a new address, and sends only the address', async () => {
    const fetched = resend(404, 201);
    expect(await addSubscriber(EMAIL, 'key')).toEqual({ added: true, isNew: true });
    expect(JSON.parse(String(fetched.mock.calls[1]?.[1].body))).toEqual({ email: EMAIL });
  });

  it.each([
    ['already on the list', 200, 201],
    ['already on the list, refused as a duplicate', 200, 409],
    ['unsure, so no welcome', 500, 201],
  ])('treats an address as added but not new: %s', async (_why, known, rest) => {
    resend(known, rest);
    expect(await addSubscriber(EMAIL, 'key')).toEqual({ added: true, isNew: false });
  });

  it('takes someone off the list, and says when it could not', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetched = resend(200, 200);
    expect(await unsubscribe(EMAIL, 'key')).toBe(true);
    expect(JSON.parse(String(fetched.mock.calls[0]?.[1].body))).toEqual({ unsubscribed: true });
    resend(200, 404);
    expect(await unsubscribe(EMAIL, 'key')).toBe(true);
    resend(200, 500);
    expect(await unsubscribe(EMAIL, 'key')).toBe(false);
  });

  it('never logs the address, and a failed welcome never throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const message = { from: 'x', replyTo: 'y', subject: 's', html: 'h', text: 't', headers: {} };
    resend(404, 500);
    expect(await addSubscriber(EMAIL, 'key')).toEqual({ added: false, isNew: false });
    await sendEmail(EMAIL, message, 'key');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error(EMAIL);
      }),
    );
    expect(await addSubscriber(EMAIL, 'key')).toEqual({ added: false, isNew: false });
    await sendEmail(EMAIL, message, 'key');
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(EMAIL);
  });
});
