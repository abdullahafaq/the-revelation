import 'server-only';
import type { z } from 'zod';
import { QF_API_HOST } from './config.ts';
import { qfCredentials } from './env.ts';
import { isRetryable, isTimeout, kindForStatus, QfError } from './errors.ts';
import { getToken, invalidateToken } from './token.ts';

const TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 300;
const MAX_DELAY_MS = 10_000;

export type QueryValue = string | number | boolean | undefined;

export function backoff(attempt: number): number {
  return BASE_DELAY_MS * 2 ** attempt + Math.random() * BASE_DELAY_MS;
}

/** QF documents no rate-limit headers, but honour Retry-After (seconds or a date) if it appears. */
export function retryAfter(response: Response): number | undefined {
  const value = response.headers.get('retry-after');
  if (!value) return undefined;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) && ms >= 0 ? Math.min(ms, MAX_DELAY_MS) : undefined;
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildUrl(path: string, query: Record<string, QueryValue>): string {
  const url = new URL(path, QF_API_HOST);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

type Attempt<T> =
  | { done: true; value: T }
  | { done: false; error: QfError; delayMs?: number | undefined; staleToken?: string };

async function attemptOnce<S extends z.ZodType>(
  url: string,
  path: string,
  clientId: string,
  schema: S,
  signal?: AbortSignal,
): Promise<Attempt<z.infer<S>>> {
  if (signal?.aborted) return { done: false, error: new QfError('network', path) };
  let token: string;
  try {
    token = await getToken();
  } catch (error) {
    if (error instanceof QfError) return { done: false, error };
    throw error;
  }

  let response: Response;
  let body: unknown;
  try {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    response = await fetch(url, {
      headers: { 'x-auth-token': token, 'x-client-id': clientId, accept: 'application/json' },
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
    if (!response.ok) {
      // An unread body holds one of the Worker's few outgoing connections open.
      await response.body?.cancel();
      const error = new QfError(kindForStatus(response.status), path, response.status);
      return response.status === 401
        ? { done: false, error, staleToken: token }
        : { done: false, error, delayMs: retryAfter(response) };
    }
    body = await response.json();
  } catch (cause) {
    if (cause instanceof SyntaxError)
      return { done: false, error: new QfError('parse', path, 200, 'not JSON') };
    return { done: false, error: new QfError(isTimeout(cause) ? 'timeout' : 'network', path) };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const where = parsed.error.issues
      .slice(0, 3)
      .map((issue) => issue.path.join('.') || '(root)')
      .join(', ');
    return {
      done: false,
      error: new QfError('parse', path, response.status, `unexpected shape at ${where}`),
    };
  }
  return { done: true, value: parsed.data };
}

/**
 * GETs a QF API path and parses the JSON with `schema`. Retries only rate limits, server errors,
 * timeouts and network failures, with backoff (the token request included); refreshes the token
 * once on a 401 without using up an attempt. `attempts` lowers the retry count for calls that
 * fail soft and must not hold a render (the Quran index's juz names).
 */
export async function qfGet<S extends z.ZodType>(
  path: string,
  query: Record<string, QueryValue>,
  schema: S,
  {
    attempts = MAX_ATTEMPTS,
    signal,
  }: { attempts?: number | undefined; signal?: AbortSignal | undefined } = {},
): Promise<z.infer<S>> {
  const url = buildUrl(path, query);
  const { clientId } = await qfCredentials();
  let refreshed = false;

  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw new QfError('network', path);
    const result = await attemptOnce(url, path, clientId, schema, signal);
    if (result.done) return result.value;

    if (signal?.aborted) throw result.error;
    if (result.staleToken !== undefined && !refreshed) {
      refreshed = true;
      invalidateToken(result.staleToken);
      attempt--;
      continue;
    }
    if (!isRetryable(result.error.kind) || attempt + 1 >= Math.min(attempts, MAX_ATTEMPTS))
      throw result.error;
    await sleep(result.delayMs ?? backoff(attempt));
  }
}
