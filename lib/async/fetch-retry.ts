/** Wait before the one retry: long enough for another Worker isolate to answer, short enough to go unnoticed. */
const RETRY_DELAY_MS = 400;

function wait(ms: number, signal: AbortSignal | null | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

/**
 * `fetch` with one quiet retry for our own API routes: a network failure or any error status other
 * than 404 is tried once more after a short wait (D-039). A 404 is a real answer; an abort is never
 * retried. Resolves to the last response, so callers keep their own `ok` check.
 */
export async function fetchWithRetry(url: string, init?: RequestInit): Promise<Response> {
  try {
    const response = await fetch(url, init);
    if (response.ok || response.status === 404) return response;
    await response.body?.cancel();
  } catch (error) {
    if (init?.signal?.aborted) throw error;
  }
  await wait(RETRY_DELAY_MS, init?.signal);
  return fetch(url, init);
}
