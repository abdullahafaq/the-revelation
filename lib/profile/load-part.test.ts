import { describe, expect, it } from 'vitest';
import { loadPart, type Part } from './load-part.ts';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('loadPart', () => {
  it('says loading, then ready with the value', async () => {
    const seen: Part<number>[] = [];
    loadPart(
      () => Promise.resolve(7),
      (part) => seen.push(part),
    );
    await flush();
    expect(seen).toEqual([{ status: 'loading' }, { status: 'ready', value: 7 }]);
  });

  it('says error when the read rejects, and when it throws before it starts', async () => {
    const rejected: Part<number>[] = [];
    loadPart<number>(
      () => Promise.reject(new Error('offline')),
      (part) => rejected.push(part),
    );
    const thrown: Part<number>[] = [];
    loadPart<number>(
      () => {
        throw new Error('no storage');
      },
      (part) => thrown.push(part),
    );
    await flush();
    expect(rejected.at(-1)).toEqual({ status: 'error' });
    expect(thrown.at(-1)).toEqual({ status: 'error' });
  });

  it('says nothing more once cancelled', async () => {
    const seen: Part<number>[] = [];
    const cancel = loadPart(
      () => Promise.resolve(7),
      (part) => seen.push(part),
    );
    cancel();
    await flush();
    expect(seen).toEqual([{ status: 'loading' }]);
  });

  it('keeps two parts apart: one failing leaves the other ready', async () => {
    const reads: Part<string>[] = [];
    const notes: Part<string[]>[] = [];
    loadPart(
      () => Promise.resolve('read'),
      (part) => reads.push(part),
    );
    loadPart<string[]>(
      () => Promise.reject(new Error('502')),
      (part) => notes.push(part),
    );
    await flush();
    expect(reads.at(-1)).toEqual({ status: 'ready', value: 'read' });
    expect(notes.at(-1)).toEqual({ status: 'error' });
  });
});
