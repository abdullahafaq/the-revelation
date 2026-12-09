import 'server-only';
import type { z } from 'zod';
import { NO_STORE } from './request.ts';

/**
 * Room for a 10,000-character note at 4 bytes a character (emoji; Arabic is 2) and its key. Anything
 * bigger isn't from our client.
 */
const MAX_BYTES = 48 * 1024;

function refusal(status: 400 | 413, error: string): Response {
  return Response.json({ error }, { status, headers: { 'Cache-Control': NO_STORE } });
}

/** Malformed input from the browser: a body or a query parameter we don't accept. */
export function badRequest(): Response {
  return refusal(400, 'bad_request');
}

/**
 * The body as text, or null past `MAX_BYTES`. Read in chunks and stopped at the cap, because
 * `Content-Length` can be absent (a chunked upload) or lie.
 */
async function boundedText(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get('content-length'));
  if (declared > MAX_BYTES) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/** The request's JSON body checked against `schema`; a 413 past 48 KB, a 400 for anything else wrong. */
export async function readJsonBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; response: Response }> {
  const text = await boundedText(request);
  if (text === null) return { ok: false, response: refusal(413, 'too_large') };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, response: badRequest() };
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, response: badRequest() };
}
