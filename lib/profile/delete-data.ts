import type { ProgressStore } from '@/lib/progress/types';
import { fill } from '@/lib/text/template';

export interface DeviceCounts {
  surahs: number;
  notes: number;
  bookmarks: number;
}

interface DeleteDataView {
  /** The confirm sheet is open. */
  open: boolean;
  /** What this device holds; null while counting, or when the count failed. */
  counts: DeviceCounts | null;
  failed: boolean;
  /** The last opening ended in Delete. */
  done: boolean;
}

export interface DeleteData {
  /** The same object until something changes, for `useSyncExternalStore`. */
  view(): DeleteDataView;
  subscribe(listener: () => void): () => void;
  /** Opens the confirm and counts what `device` holds: this device's store even when signed in. */
  open(device: Pick<ProgressStore, 'getReadSurahs' | 'getAllNotes' | 'getBookmarks'>): void;
  keep(): void;
  confirm(): void;
}

interface Options {
  /** Clears this device's progress and swaps in a store that reads nothing. */
  forget(): void;
}

const CLOSED: DeleteDataView = { open: false, counts: null, failed: false, done: false };

/** Profile's "Delete this device's data": a confirm that counts first, and deletes only on Delete. */
export function createDeleteData({ forget }: Options): DeleteData {
  let current = CLOSED;
  // Each opening's count lands only on that opening.
  let opening = 0;
  const listeners = new Set<() => void>();

  function set(next: Partial<DeleteDataView>) {
    current = { ...current, ...next };
    for (const listener of listeners) listener();
  }

  return {
    view: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    open(device) {
      opening += 1;
      const mine = opening;
      set({ open: true, counts: null, failed: false, done: false });
      Promise.all([device.getReadSurahs(), device.getAllNotes(), device.getBookmarks()]).then(
        ([read, notes, bookmarks]) => {
          if (mine !== opening || !current.open) return;
          set({
            counts: { surahs: Object.keys(read).length, notes: notes.length, bookmarks: bookmarks.length },
          });
        },
        () => {
          if (mine === opening && current.open) set({ failed: true });
        },
      );
    },
    keep() {
      opening += 1;
      if (current.open) set({ open: false });
    },
    confirm() {
      if (!current.open) return;
      opening += 1;
      forget();
      set({ open: false, done: true });
    },
  };
}

export interface CountsCopy {
  /** `{surahs}`, `{notes}` and `{bookmarks}`, each one of the lines below. */
  counts: string;
  surahs: string;
  surahsOne: string;
  notes: string;
  notesOne: string;
  bookmarks: string;
  bookmarksOne: string;
}

function count(n: number, many: string, one: string, locale: string): string {
  return n === 1 ? one : fill(many, { n: n.toLocaleString(locale) });
}

/** "12 read surahs, 1 note, 5 bookmarks on this device", from the content copy. */
export function countsText(counts: DeviceCounts, copy: CountsCopy, locale: string): string {
  return fill(copy.counts, {
    surahs: count(counts.surahs, copy.surahs, copy.surahsOne, locale),
    notes: count(counts.notes, copy.notes, copy.notesOne, locale),
    bookmarks: count(counts.bookmarks, copy.bookmarks, copy.bookmarksOne, locale),
  });
}
