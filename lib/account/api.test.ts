import { describe, expect, it, vi } from 'vitest';
import { fetchMe, logout } from './api.ts';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function fetchAnswering(answer: Response | Error) {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

describe('fetchMe', () => {
  it('asks /api/auth/me without the HTTP cache', async () => {
    const fetch = fetchAnswering(json({ signedIn: false }));
    await fetchMe(fetch);
    expect(fetch).toHaveBeenCalledWith('/api/auth/me', expect.objectContaining({ cache: 'no-store' }));
  });

  it('reads a signed-in reader', async () => {
    const fetch = fetchAnswering(json({ signedIn: true, firstName: 'Amina', account: 'acct-1' }));
    expect(await fetchMe(fetch)).toEqual({ status: 'signed-in', firstName: 'Amina', account: 'acct-1' });
  });

  it('keeps a missing first name as null', async () => {
    const fetch = fetchAnswering(json({ signedIn: true, firstName: null, account: 'acct-1' }));
    expect(await fetchMe(fetch)).toEqual({ status: 'signed-in', firstName: null, account: 'acct-1' });
  });

  it('reads a signed-out reader', async () => {
    expect(await fetchMe(fetchAnswering(json({ signedIn: false })))).toEqual({ status: 'signed-out' });
  });

  it('asks again once after 500 ms when the refresh is refused, as another tab may have just rotated it', async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi
        .fn(async (_input: RequestInfo | URL, _init?: RequestInit) => json({ signedIn: false }))
        .mockResolvedValueOnce(json({ error: 'refresh_failed' }, 401))
        .mockResolvedValueOnce(json({ signedIn: true, firstName: 'Amina', account: 'acct-1' }));
      const me = fetchMe(fetch);
      await vi.advanceTimersByTimeAsync(499);
      expect(fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(await me).toEqual({ status: 'signed-in', firstName: 'Amina', account: 'acct-1' });
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads a refresh refused twice as expired', async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
        json({ error: 'refresh_failed' }, 401),
      );
      const me = fetchMe(fetch);
      await vi.advanceTimersByTimeAsync(500);
      expect(await me).toEqual({ status: 'expired' });
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads anything else as quietly signed out', async () => {
    for (const answer of [
      json({ error: 'upstream' }, 502),
      json({ error: 'unavailable' }, 503),
      new Response('oops', { status: 500 }),
      json({ signedIn: true }),
      json({ signedIn: true, firstName: 'A', account: '' }),
      new TypeError('Failed to fetch'),
    ]) {
      expect(await fetchMe(fetchAnswering(answer))).toEqual({ status: 'signed-out' });
    }
  });
});

describe('logout', () => {
  it('posts JSON to /api/auth/logout', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));
    await logout(fetch);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('/api/auth/logout');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('content-type')).toBe('application/json');
  });

  it('rejects when the server refuses', async () => {
    await expect(logout(fetchAnswering(json({ error: 'forbidden' }, 403)))).rejects.toThrow();
  });
});
