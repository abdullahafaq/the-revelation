import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWithRetry } from './fetch-retry.ts';

const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number) => new Response(status === 200 ? '{}' : null, { status });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('fetchWithRetry', () => {
  it('returns a good response without retrying', async () => {
    fetchMock.mockResolvedValueOnce(reply(200));
    expect((await fetchWithRetry('/api/x')).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry a 404', async () => {
    fetchMock.mockResolvedValueOnce(reply(404));
    expect((await fetchWithRetry('/api/x')).status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([500, 502, 405])('retries a %i once and returns the second answer', async (status) => {
    fetchMock.mockResolvedValueOnce(reply(status)).mockResolvedValueOnce(reply(200));
    const pending = fetchWithRetry('/api/x');
    await vi.runAllTimersAsync();
    expect((await pending).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries a network failure once, and only once', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(reply(502));
    const pending = fetchWithRetry('/api/x');
    await vi.runAllTimersAsync();
    expect((await pending).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never retries after an abort', async () => {
    const controller = new AbortController();
    controller.abort();
    fetchMock.mockRejectedValueOnce(new DOMException('aborted', 'AbortError'));
    await expect(fetchWithRetry('/api/x', { signal: controller.signal })).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops waiting when aborted during the pause', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce(reply(500));
    const pending = fetchWithRetry('/api/x', { signal: controller.signal });
    const settled = expect(pending).rejects.toBeDefined();
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    await settled;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
