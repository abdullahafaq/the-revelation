'use client';

import { type RefObject, useEffect, useState } from 'react';

// The reading line sits under the nav and the reader bar; a verse is "current" once its top
// crosses it, as on the board (the verse in view drives Continue, the page line and ←/→).
const READING_LINE = '-160px 0px -55% 0px';

/**
 * The ayah number nearest the top of the reading area. `rows` names the rendered set (its count,
 * mode and tab): when it changes the rows were replaced, so the observer starts over on the new ones.
 */
export function useCurrentVerse(container: RefObject<HTMLElement | null>, rows: string): number | null {
  const [current, setCurrent] = useState<number | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `rows` changes when the rendered rows are replaced; the effect re-queries them.
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const visible = new Set<number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const ayah = Number((entry.target as HTMLElement).dataset.ayah);
          if (entry.isIntersecting) visible.add(ayah);
          else visible.delete(ayah);
        }
        if (visible.size > 0) setCurrent(Math.min(...visible));
      },
      { rootMargin: READING_LINE },
    );
    for (const row of root.querySelectorAll('[data-ayah]')) observer.observe(row);
    return () => observer.disconnect();
  }, [container, rows]);

  return current;
}
