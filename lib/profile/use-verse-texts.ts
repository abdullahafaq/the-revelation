'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchWithRetry } from '../async/fetch-retry.ts';
import { createVerseTextLoader } from './verse-text-loader.ts';

// "Near the screen" is within one screen's height above or below it.
const NEAR = '100% 0px';

/**
 * Bookmark text for the cards near the screen, fetched in the browser from the verse page route
 * (never stored by us: it is Quran text). `track` is called from each card's ref.
 */
export function useVerseTexts() {
  const [, setVersion] = useState(0);
  const [loader] = useState(() =>
    createVerseTextLoader<Element>({
      fetch: fetchWithRetry,
      watch: (onNear) => {
        const observer = new IntersectionObserver(
          (entries) => onNear(entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target)),
          { rootMargin: NEAR },
        );
        return { observe: (card) => observer.observe(card), unobserve: (card) => observer.unobserve(card) };
      },
      onChange: () => setVersion((n) => n + 1),
    }),
  );

  useEffect(() => () => loader.cancel(), [loader]);

  const track = useCallback((key: string, card: Element) => loader.track(key, card), [loader]);
  return { track, textOf: loader.textOf };
}
