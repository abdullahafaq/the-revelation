import type { ListenerPart } from './listener-files.ts';
import { PartialFile, type ResumePolicy, resumableFetch } from './resumable-fetch.ts';

/** Browsers open six connections to a site on HTTP/1; more would only wait behind them. */
const AT_ONCE = 6;

/** Our own host is quick, so a slow pace is the reader's network, and it gives way to tilawa.dev sooner. */
const POLICY: Partial<ResumePolicy> = { answerMs: 10_000, slowRetries: 0 };

/** A model's parts as they arrive. Kept between tries, so Cancel and Try again never throw bytes away. */
export class PartedFile {
  private held = new Map<string, PartialFile>();

  part(path: string): PartialFile {
    const part = this.held.get(path) ?? new PartialFile();
    this.held.set(path, part);
    return part;
  }

  get size(): number {
    let size = 0;
    for (const part of this.held.values()) size += part.size;
    return size;
  }

  clear() {
    this.held.clear();
  }
}

/**
 * Fetches a model's parts together and answers with the whole file, in order. Nothing here trusts the bytes:
 * Tilawa checks their length and SHA-256 as it would its own download.
 */
export async function fetchParts(
  parts: readonly ListenerPart[],
  signal: AbortSignal,
  file: PartedFile,
  onBytes: (size: number) => void,
  policy: Partial<ResumePolicy> = POLICY,
  fetchFn?: typeof fetch,
): Promise<Response> {
  // One part failing for good stops the others at once, so the fallback has the line to itself.
  const stop = new AbortController();
  const cancel = () => stop.abort(signal.reason);
  signal.throwIfAborted();
  signal.addEventListener('abort', cancel, { once: true });
  const queue = [...parts];

  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { path, bytes } = next;
      const held = file.part(path);
      if (held.size === bytes) continue;
      const response = await resumableFetch(stop.signal, held, policy, fetchFn)(path);
      if (!response.ok) throw new Error(`${response.status} fetching ${path}`);
      const reader = response.body?.getReader();
      while (reader && !(await reader.read()).done) onBytes(file.size);
      if (held.size !== bytes) {
        held.clear();
        throw new Error(`${path} is not ${bytes} bytes`);
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  } catch (error) {
    stop.abort();
    throw error;
  } finally {
    signal.removeEventListener('abort', cancel);
  }

  const pieces = parts.flatMap(({ path }) => file.part(path).pieces);
  let at = 0;
  return new Response(
    new ReadableStream<Uint8Array>({
      pull(stream) {
        const piece = pieces[at++];
        if (piece) stream.enqueue(piece);
        else stream.close();
      },
    }),
  );
}
