import { parseVerseKey } from '../quran/verse-key.ts';
import { type VerseText, verseTextsFrom } from '../today/snippet.ts';
import { pagesToFetch, versePagePath } from './bookmarks.ts';

export type VerseTextState = { status: 'waiting' } | ({ status: 'ready' } & VerseText) | { status: 'failed' };

/** Watches cards and reports the ones that come near the screen (an IntersectionObserver in the browser). */
interface Watcher<E> {
  observe(card: E): void;
  unobserve(card: E): void;
}

interface Deps<E> {
  fetch: (url: string, init: { signal: AbortSignal }) => Promise<Response>;
  watch: (onNear: (cards: E[]) => void) => Watcher<E>;
  /** Called whenever a page lands or fails, so the view can redraw. */
  onChange: () => void;
}

type PageState =
  | { status: 'pending' }
  | { status: 'ready'; texts: Map<number, VerseText> }
  | { status: 'failed' };

/**
 * Loads bookmark text only for cards near the screen. A card is watched until it comes near; its
 * verse page then joins a queue fetched one request at a time, and every page is asked for once,
 * however many bookmarked ayahs it holds. Quran text is held in memory only, never stored.
 */
export function createVerseTextLoader<E>({ fetch, watch, onChange }: Deps<E>) {
  const pages = new Map<string, PageState>();
  const cards = new Map<E, string>();
  const queue: string[] = [];
  let watcher: Watcher<E> | null = null;
  let current: { path: string; controller: AbortController } | null = null;

  async function pump(): Promise<void> {
    if (current) return;
    const path = queue.shift();
    if (path === undefined) return;
    const controller = new AbortController();
    current = { path, controller };
    let next: PageState = { status: 'failed' };
    try {
      const response = await fetch(path, { signal: controller.signal });
      if (response.ok) {
        const texts = verseTextsFrom(await response.json());
        if (texts) next = { status: 'ready', texts };
      }
    } catch {
      // A failed page leaves its cards on the quiet fallback; an abort is dropped below.
    }
    current = null;
    if (!controller.signal.aborted) {
      pages.set(path, next);
      onChange();
    }
    void pump();
  }

  function near(nearCards: E[]): void {
    const keys: string[] = [];
    for (const card of nearCards) {
      const key = cards.get(card);
      if (key === undefined) continue;
      keys.push(key);
      watcher?.unobserve(card);
    }
    for (const path of pagesToFetch(keys, new Set(pages.keys()))) {
      pages.set(path, { status: 'pending' });
      queue.push(path);
    }
    void pump();
  }

  /** Watches a card for its key; returns the cleanup for when the card goes. */
  function track(key: string, card: E): () => void {
    const path = versePagePath(key);
    // A card whose page is already asked for needs no watching.
    if (path === null || pages.has(path)) return () => {};
    watcher ??= watch(near);
    cards.set(card, key);
    watcher.observe(card);
    return () => {
      cards.delete(card);
      watcher?.unobserve(card);
    };
  }

  function textOf(key: string): VerseTextState {
    const range = parseVerseKey(key);
    const path = versePagePath(key);
    if (!range || path === null) return { status: 'failed' };
    const page = pages.get(path);
    if (!page || page.status === 'pending') return { status: 'waiting' };
    if (page.status === 'failed') return { status: 'failed' };
    const text = page.texts.get(range.from);
    return text ? { status: 'ready', ...text } : { status: 'failed' };
  }

  /** Drops the queue and the request in flight (the view has gone). */
  function cancel(): void {
    for (const path of queue.splice(0)) pages.delete(path);
    if (current) {
      pages.delete(current.path);
      current.controller.abort();
    }
  }

  return { track, textOf, cancel };
}
