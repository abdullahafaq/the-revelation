import { describe, expect, it, vi } from 'vitest';
import { setWelcomed, WELCOMED_KEY } from '@/lib/onboarding/welcomed';
import { PROGRESS_KEYS } from '@/lib/progress/keys';
import { createLocalStore, forgetDevice } from '@/lib/progress/local-store';
import type { ProgressStore } from '@/lib/progress/types';
import { countsText, createDeleteData, type DeleteData } from './delete-data.ts';

class FakeStorage implements Storage {
  data = new Map<string, string>();
  failWrites = false;
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new DOMException('full', 'QuotaExceededError');
    this.data.set(key, value);
  }
}

type Counted = Pick<ProgressStore, 'getReadSurahs' | 'getAllNotes' | 'getBookmarks'>;

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

/** A device holding 2 read surahs, 1 note and 3 bookmarks, one of them only in memory. */
async function device() {
  const storage = new FakeStorage();
  let store = createLocalStore(storage);
  await store.markSurahRead(1);
  await store.markSurahRead(2);
  await store.saveNote('68:4', 'a line');
  await store.setBookmark('1:1', true);
  await store.setBookmark('2:255', true);
  storage.failWrites = true;
  await store.setBookmark('68:4', true);
  storage.failWrites = false;
  setWelcomed(storage);
  const forget = vi.fn(() => {
    store = forgetDevice(storage);
  });
  return { storage, forget, current: () => store };
}

function opened(flow: DeleteData, store: Counted) {
  flow.open(store);
  return settle();
}

describe('createDeleteData', () => {
  it('opens with what this device holds', async () => {
    const { forget, current } = await device();
    const flow = createDeleteData({ forget });
    expect(flow.view().open).toBe(false);
    flow.open(current());
    expect(flow.view()).toMatchObject({ open: true, counts: null, failed: false });
    await settle();
    expect(flow.view().counts).toEqual({ surahs: 2, notes: 1, bookmarks: 3 });
  });

  it('keeps everything when the reader keeps it', async () => {
    const { storage, forget, current } = await device();
    const flow = createDeleteData({ forget });
    await opened(flow, current());
    flow.keep();
    expect(flow.view()).toMatchObject({ open: false, done: false });
    expect(forget).not.toHaveBeenCalled();
    expect(storage.data.has(PROGRESS_KEYS.read)).toBe(true);
    expect(storage.data.has(WELCOMED_KEY)).toBe(true);
    expect(await current().getBookmarks()).toHaveLength(3);
  });

  it('forgets storage, memory and the welcome alike on Delete, and says it is done', async () => {
    const { storage, forget, current } = await device();
    const flow = createDeleteData({ forget });
    await opened(flow, current());
    flow.confirm();
    expect(forget).toHaveBeenCalledOnce();
    expect(flow.view()).toMatchObject({ open: false, done: true });
    for (const key of Object.values(PROGRESS_KEYS)) expect(storage.data.has(key)).toBe(false);
    // The device starts fresh, so the landing page offers /welcome again (D-102).
    expect(storage.data.has(WELCOMED_KEY)).toBe(false);
    expect(await current().getBookmarks()).toEqual([]);
    expect(await current().getReadSurahs()).toEqual({});
    expect(await current().getAllNotes()).toEqual([]);
  });

  it('deletes nothing unless the sheet is open', async () => {
    const { forget } = await device();
    const flow = createDeleteData({ forget });
    flow.confirm();
    expect(forget).not.toHaveBeenCalled();
    expect(flow.view().done).toBe(false);
  });

  it('still offers the choice when the count fails', async () => {
    const { forget, current } = await device();
    const flow = createDeleteData({ forget });
    await opened(flow, { ...current(), getBookmarks: () => Promise.reject(new Error('no')) });
    expect(flow.view()).toMatchObject({ open: true, counts: null, failed: true });
    flow.confirm();
    expect(forget).toHaveBeenCalledOnce();
  });

  it("never shows an earlier opening's count in a later one", async () => {
    const { forget, current } = await device();
    const flow = createDeleteData({ forget });
    let release: (keys: string[]) => void = () => undefined;
    const slow: Counted = {
      ...current(),
      getBookmarks: () =>
        new Promise<string[]>((resolve) => {
          release = resolve;
        }),
    };
    flow.open(slow);
    flow.keep();
    await opened(flow, current());
    release(['1:1']);
    await settle();
    expect(flow.view().counts).toEqual({ surahs: 2, notes: 1, bookmarks: 3 });
  });

  it('forgets the last "done" when opened again', async () => {
    const { forget, current } = await device();
    const flow = createDeleteData({ forget });
    await opened(flow, current());
    flow.confirm();
    await opened(flow, current());
    expect(flow.view().done).toBe(false);
  });

  it('tells subscribers of each change and keeps the same view in between', async () => {
    const { forget, current } = await device();
    const flow = createDeleteData({ forget });
    const listener = vi.fn();
    const stop = flow.subscribe(listener);
    const first = flow.view();
    expect(flow.view()).toBe(first);
    await opened(flow, current());
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    flow.keep();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('countsText', () => {
  const copy = {
    counts: '{surahs}|{notes}|{bookmarks}',
    surahs: '{n} S',
    surahsOne: 'one S',
    notes: '{n} N',
    notesOne: 'one N',
    bookmarks: '{n} B',
    bookmarksOne: 'one B',
  };

  it('fills each count, with the one-form for exactly one', () => {
    expect(countsText({ surahs: 12, notes: 1, bookmarks: 0 }, copy, 'en')).toBe('12 S|one N|0 B');
    expect(countsText({ surahs: 1, notes: 3, bookmarks: 1 }, copy, 'en')).toBe('one S|3 N|one B');
  });

  it('writes large counts with the locale separators', () => {
    expect(countsText({ surahs: 114, notes: 1284, bookmarks: 12000 }, copy, 'en')).toBe(
      '114 S|1,284 N|12,000 B',
    );
  });
});
