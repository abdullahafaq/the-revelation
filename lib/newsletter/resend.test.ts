import { afterEach, describe, expect, it, vi } from 'vitest';
import { addSubscriber } from './resend.ts';

vi.mock('server-only', () => ({}));

const answer = (status: number) => vi.fn(async () => new Response('{}', { status }));

describe('addSubscriber', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends only the address, never a subscription status', async () => {
    const fetched = answer(201);
    vi.stubGlobal('fetch', fetched);
    expect(await addSubscriber('a@example.com', 'key')).toBe('ok');
    const [, init] = fetched.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ email: 'a@example.com' });
  });

  it('treats an address already on the list as added', async () => {
    vi.stubGlobal('fetch', answer(409));
    expect(await addSubscriber('a@example.com', 'key')).toBe('ok');
  });

  it('fails without logging the address', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', answer(500));
    expect(await addSubscriber('a@example.com', 'key')).toBe('failed');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('a@example.com');
      }),
    );
    expect(await addSubscriber('a@example.com', 'key')).toBe('failed');
    expect(JSON.stringify(log.mock.calls)).not.toContain('a@example.com');
  });
});
