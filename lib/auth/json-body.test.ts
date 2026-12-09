import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { readJsonBody } from './json-body.ts';
import { noteBody } from './user-input.ts';

const schema = z.object({ key: z.string() });
const CAP = 48 * 1024;

function post(body: BodyInit | null, headers: Record<string, string> = {}): Request {
  return new Request('https://quranrevelation.org/api/user/bookmarks', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
    ...(body instanceof ReadableStream && { duplex: 'half' }),
  });
}

/** A body sent in chunks with no Content-Length, as a chunked upload would arrive. */
function streamed(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 1024) controller.enqueue(bytes.slice(i, i + 1024));
      controller.close();
    },
  });
}

async function failure(result: Awaited<ReturnType<typeof readJsonBody>>) {
  if (result.ok) throw new Error('expected a failure');
  return { status: result.response.status, body: await result.response.json() };
}

describe('readJsonBody', () => {
  it('parses a body that matches the schema', async () => {
    expect(await readJsonBody(post(JSON.stringify({ key: '68:4' })), schema)).toEqual({
      ok: true,
      data: { key: '68:4' },
    });
  });

  it('answers 400 for a body that is empty, not JSON or the wrong shape', async () => {
    for (const body of [null, '', '{', 'not json', JSON.stringify({ key: 4 }), JSON.stringify([])]) {
      expect(await failure(await readJsonBody(post(body), schema))).toEqual({
        status: 400,
        body: { error: 'bad_request' },
      });
    }
  });

  it('answers 413 for a body of 48 KB and one byte', async () => {
    const wrapper = JSON.stringify({ key: '' }).length;
    const exact = JSON.stringify({ key: 'x'.repeat(CAP - wrapper) });
    const over = JSON.stringify({ key: 'x'.repeat(CAP - wrapper + 1) });
    expect((await readJsonBody(post(exact), schema)).ok).toBe(true);
    expect(await failure(await readJsonBody(post(over), schema))).toEqual({
      status: 413,
      body: { error: 'too_large' },
    });
  });

  it('answers 413 for a streamed body over 48 KB with no Content-Length', async () => {
    const big = JSON.stringify({ key: 'x'.repeat(CAP + 1) });
    expect((await failure(await readJsonBody(post(streamed(big)), schema))).status).toBe(413);
  });

  it('answers 413 from a Content-Length over 48 KB without reading the body', async () => {
    const request = post(JSON.stringify({ key: '68:4' }), { 'content-length': String(CAP + 1) });
    expect((await failure(await readJsonBody(request, schema))).status).toBe(413);
  });

  it('takes a note of 10,000 characters however many bytes each one needs', async () => {
    // Arabic letters are 2 bytes in UTF-8 and emoji 4, so 10,000 of them run to 20 KB and 40 KB.
    for (const letter of ['ب', '😀']) {
      const body = JSON.stringify({ key: '68:4', text: letter.repeat(10_000) });
      const result = await readJsonBody(post(body), noteBody);
      expect(result.ok && [...result.data.text].length).toBe(10_000);
    }
  });
});
