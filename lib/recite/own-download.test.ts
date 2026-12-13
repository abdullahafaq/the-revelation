import { describe, expect, it } from 'vitest';
import { modelParts } from './listener-files.ts';
import { fetchParts, PartedFile } from './own-download.ts';

const FILE = Uint8Array.from({ length: 20_000_000 }, (_, i) => i % 251);
const parts = modelParts({ id: 'm', version: '1', bytes: FILE.length });
const QUICK = { retryDelayMs: 1, emptyRetries: 1 };

/** Serves each part whole, as Workers does, whatever range is asked for. */
function host(broken: (path: string) => Response | null = () => null) {
  const asked: string[] = [];
  const fetchFn = (async (path: string) => {
    asked.push(path);
    const at = parts.findIndex((part) => part.path === path) * 8_000_000;
    return broken(path) ?? new Response(FILE.slice(at, at + 8_000_000));
  }) as unknown as typeof fetch;
  return { asked, fetchFn };
}

const run = (fetchFn: typeof fetch, file = new PartedFile(), sizes: number[] = []) =>
  fetchParts(parts, new AbortController().signal, file, (n) => sizes.push(n), QUICK, fetchFn);

describe('modelParts', () => {
  it('cuts a model into parts Workers accepts, which add up to it', () => {
    expect(parts.map((p) => p.bytes)).toEqual([8_000_000, 8_000_000, 4_000_000]);
    expect(parts[2]?.path).toBe('/listener/m/1/part-3.bin');
  });
});

describe('fetchParts', () => {
  it('joins the parts in order and counts every byte', async () => {
    const sizes: number[] = [];
    const response = await run(host().fetchFn, undefined, sizes);
    expect(Buffer.from(await response.arrayBuffer()).equals(Buffer.from(FILE))).toBe(true);
    expect(sizes.at(-1)).toBe(FILE.length);
  });

  it('fails when a part is missing or the wrong length, so tilawa.dev can take over', async () => {
    const missing = host((path) => (path.includes('part-2') ? new Response('', { status: 404 }) : null));
    await expect(run(missing.fetchFn)).rejects.toThrow('404');
    const short = host((path) => (path.includes('part-3') ? new Response('a page') : null));
    await expect(run(short.fetchFn)).rejects.toThrow('not 4000000 bytes');
  });

  it('asks again only for the parts it does not have', async () => {
    const file = new PartedFile();
    const missing = host((path) => (path.includes('part-3') ? new Response('', { status: 404 }) : null));
    await expect(run(missing.fetchFn, file)).rejects.toThrow('404');
    for (const [i, part] of parts.slice(0, 2).entries())
      if (file.part(part.path).size === 0) file.part(part.path).add(FILE.slice(i * 8e6, (i + 1) * 8e6));
    const second = host();
    const response = await run(second.fetchFn, file);
    expect((await response.arrayBuffer()).byteLength).toBe(FILE.length);
    expect(second.asked).toContain(parts[2]?.path);
  });
});
