import { describe, expect, it } from 'vitest';
import { PartialFile, type ResumePolicy, resumableFetch } from './resumable-fetch.ts';

const POLICY: ResumePolicy = {
  answerMs: 40,
  stallMs: 40,
  windowMs: 30,
  slowBytesPerSecond: 1_000,
  slowRetries: 2,
  emptyRetries: 2,
  retryDelayMs: 1,
};
const FILE = Uint8Array.from({ length: 100 }, (_, i) => i);
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Script = (from: number, signal: AbortSignal) => AsyncGenerator<Uint8Array>;

/** A server whose nth connection follows the nth script (the last one repeats). */
function server(...scripts: Script[]) {
  const ranges: number[] = [];
  const fetchFn = (async (_url: string, init?: RequestInit) => {
    const range = new Headers(init?.headers).get('Range');
    const from = range ? Number(/bytes=(\d+)-/.exec(range)?.[1]) : 0;
    ranges.push(from);
    const script = scripts[Math.min(ranges.length, scripts.length) - 1] as Script;
    const pieces = script(from, init?.signal as AbortSignal);
    const body = new ReadableStream<Uint8Array>({
      async pull(stream) {
        const { done, value } = await pieces.next();
        if (done) stream.close();
        else stream.enqueue(value);
      },
    });
    return new Response(body, { status: range ? 206 : 200 });
  }) as unknown as typeof fetch;
  return { ranges, fetchFn };
}

const rest: Script = async function* (from) {
  yield FILE.slice(from);
};
const stalls: Script = async function* (from) {
  yield FILE.slice(from, from + 30);
  await pause(10_000);
};
const breaks: Script = async function* (from) {
  yield FILE.slice(from, from + 30);
  throw new TypeError('network error');
};
const crawls: Script = async function* (from) {
  for (let at = from; at < FILE.length; at++) {
    await pause(5);
    yield FILE.slice(at, at + 1);
  }
};

async function download(
  fetchFn: typeof fetch,
  signal = new AbortController().signal,
  partial = new PartialFile(),
) {
  const response = await resumableFetch(signal, partial, POLICY, fetchFn)('https://example.test/model');
  return new Uint8Array(await response.arrayBuffer());
}

describe('resumableFetch', () => {
  it('passes a healthy download straight through', async () => {
    const s = server(rest);
    expect(await download(s.fetchFn)).toEqual(FILE);
    expect(s.ranges).toEqual([0]);
  });

  it.each([
    ['stalls', stalls],
    ['breaks', breaks],
  ])('carries on from the same byte when a connection %s', async (_, script) => {
    const s = server(script, rest);
    expect(await download(s.fetchFn)).toEqual(FILE);
    expect(s.ranges).toEqual([0, 30]);
  });

  it('leaves a crawling connection for a new one, with every byte in place', async () => {
    const s = server(crawls, rest);
    expect(await download(s.fetchFn)).toEqual(FILE);
    expect(s.ranges).toHaveLength(2);
    expect(s.ranges[1]).toBeGreaterThan(0);
  });

  it('stops reconnecting for slowness alone, so a slow network still finishes', async () => {
    const s = server(crawls);
    expect(await download(s.fetchFn)).toEqual(FILE);
    expect(s.ranges).toHaveLength(1 + POLICY.slowRetries);
  });

  it('fails once new connections bring nothing', async () => {
    const dead: Script = async function* () {
      yield await Promise.reject(new TypeError('offline'));
    };
    const s = server(breaks, dead);
    await expect(download(s.fetchFn)).rejects.toThrow('offline');
    expect(s.ranges).toHaveLength(1 + POLICY.emptyRetries);
  });

  it('carries on from what an earlier try brought', async () => {
    const partial = new PartialFile();
    const dead: Script = async function* () {
      yield await Promise.reject(new TypeError('offline'));
    };
    await expect(download(server(breaks, dead).fetchFn, undefined, partial)).rejects.toThrow('offline');
    expect(partial.size).toBe(30);

    const again = server(rest);
    expect(await download(again.fetchFn, undefined, partial)).toEqual(FILE);
    expect(again.ranges).toEqual([30]);
  });

  it('finishes when the connection broke after the last byte', async () => {
    const partial = new PartialFile();
    partial.add(FILE);
    const none = (async () => new Response(null, { status: 416 })) as unknown as typeof fetch;
    expect(await download(none, undefined, partial)).toEqual(FILE);
  });

  it('passes over what it holds when the server ignores the range and sends the whole file', async () => {
    let calls = 0;
    const ignoring = (async () => {
      calls++;
      if (calls > 1) return new Response(FILE, { status: 200 });
      const pieces = breaks(0, new AbortController().signal);
      return new Response(
        new ReadableStream<Uint8Array>({
          async pull(stream) {
            const { value } = await pieces.next();
            if (value) stream.enqueue(value);
          },
        }),
      );
    }) as unknown as typeof fetch;
    expect(await download(ignoring)).toEqual(FILE);
    expect(calls).toBe(2);
  });

  it('stops at once when the reader cancels', async () => {
    const abort = new AbortController();
    const s = server(stalls);
    const running = download(s.fetchFn, abort.signal);
    setTimeout(() => abort.abort(), 10);
    await expect(running).rejects.toThrow();
    await pause(80);
    expect(s.ranges).toEqual([0]);
  });
});
