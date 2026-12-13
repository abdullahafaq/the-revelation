/**
 * A large download that survives a bad connection. Now and then one connection to tilawa.dev crawls or
 * stops while a new one is fast again (measured, D-169), and a phone changes network. So a
 * connection that stalls, crawls or breaks is dropped, and a new one carries on from the same byte.
 */
export interface ResumePolicy {
  /** How long a connection may take to answer: a busy host can need ten seconds. */
  answerMs: number;
  /** No bytes for this long, once it has answered, drops it. */
  stallMs: number;
  /** The pace is judged over this long. */
  windowMs: number;
  /** Slower than this is worth one more try on a new connection. */
  slowBytesPerSecond: number;
  /** How often slowness alone may reconnect: a reader on a slow network should not keep starting over. */
  slowRetries: number;
  /** Connections in a row that bring nothing before the download fails. */
  emptyRetries: number;
  retryDelayMs: number;
}

const POLICY: ResumePolicy = {
  answerMs: 20_000,
  stallMs: 10_000,
  windowMs: 8_000,
  slowBytesPerSecond: 400_000,
  slowRetries: 2,
  emptyRetries: 3,
  retryDelayMs: 1_000,
};

/** What has arrived so far. Held by the caller, so trying again carries on instead of starting over. */
export class PartialFile {
  pieces: Uint8Array[] = [];
  size = 0;

  add(piece: Uint8Array) {
    this.pieces.push(piece);
    this.size += piece.length;
  }

  clear() {
    this.pieces = [];
    this.size = 0;
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A `fetch` for one file whose body is whole even when several connections had to bring it. */
export function resumableFetch(
  signal: AbortSignal,
  partial: PartialFile = new PartialFile(),
  overrides: Partial<ResumePolicy> = {},
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): (url: string) => Promise<Response> {
  const policy = { ...POLICY, ...overrides };
  return async (url) => {
    /** Pieces from an earlier try, handed over before any new ones. */
    let replayed = 0;
    let complete = false;
    let slowLeft = policy.slowRetries;
    let empty = 0;
    let connection = new AbortController();
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    let windowStart = 0;
    let windowBytes = 0;
    /** Bytes of this connection already held, from a host that sends the whole file again. */
    let skip = 0;

    const abandon = () => connection.abort();
    signal.addEventListener('abort', abandon);

    const drop = () => {
      connection.abort();
      connection = new AbortController();
      reader = null;
    };
    const within = <T>(work: Promise<T>, ms: number): Promise<T> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('The connection stalled')), ms);
      });
      work.catch(() => undefined);
      return Promise.race([work, late]).finally(() => clearTimeout(timer));
    };

    const connect = async (): Promise<Response> => {
      const response = await within(
        fetchFn(url, {
          signal: connection.signal,
          ...(partial.size > 0 ? { headers: { Range: `bytes=${partial.size}-` } } : {}),
        }),
        policy.answerMs,
      );
      // 416: there is no more to ask for, because the connection broke after the last byte.
      if (partial.size > 0 && response.status === 416) {
        complete = true;
        return response;
      }
      // Anything but the file or the rest of it would put bytes in the wrong place.
      if (partial.size > 0 && response.status !== 206 && response.status !== 200)
        throw new Error(`${response.status} resuming ${url}`);
      // Workers' static assets ignore ranges: the start is read again and passed over.
      skip = response.status === 200 ? partial.size : 0;
      reader = response.body?.getReader() ?? null;
      windowStart = Date.now();
      windowBytes = 0;
      return response;
    };

    /** The next piece of the file, from whichever connection has it; null at the end. */
    const next = async (): Promise<Uint8Array | null> => {
      const held = partial.pieces[replayed];
      if (held) {
        replayed++;
        return held;
      }
      for (;;) {
        signal.throwIfAborted();
        try {
          if (!reader) await connect();
          if (complete) return null;
          if (!reader) throw new Error(`No body for ${url}`);
          const { done, value: sent } = await within(reader.read(), policy.stallMs);
          if (done) return null;
          windowBytes += sent.length;
          const value = sent.subarray(skip);
          skip -= sent.length - value.length;
          if (value.length > 0) {
            empty = 0;
            partial.add(value);
            replayed++;
          }
          const elapsed = Date.now() - windowStart;
          if (elapsed >= policy.windowMs) {
            if (windowBytes / (elapsed / 1000) < policy.slowBytesPerSecond && slowLeft > 0) {
              slowLeft--;
              drop();
            }
            windowStart = Date.now();
            windowBytes = 0;
          }
          if (value.length > 0) return value;
        } catch (error) {
          signal.throwIfAborted();
          drop();
          empty++;
          if (empty > policy.emptyRetries) throw error;
          await wait(policy.retryDelayMs * empty);
        }
      }
    };

    // The first answer decides between a missing file and a bad connection, so its status is passed on.
    let first: Response | null = null;
    while (!first) {
      try {
        first = await connect();
      } catch (error) {
        signal.throwIfAborted();
        drop();
        empty++;
        if (empty > policy.emptyRetries) throw error;
        await wait(policy.retryDelayMs * empty);
      }
    }
    if (!first.ok && !complete) return first;

    const body = new ReadableStream<Uint8Array>({
      async pull(stream) {
        try {
          const piece = await next();
          if (piece) stream.enqueue(piece);
          else {
            signal.removeEventListener('abort', abandon);
            stream.close();
          }
        } catch (error) {
          stream.error(error);
        }
      },
      cancel: abandon,
    });
    return new Response(body, { status: 200 });
  };
}
