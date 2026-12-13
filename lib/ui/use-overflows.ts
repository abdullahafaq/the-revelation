'use client';

import { type RefObject, useEffect, useState } from 'react';

/** True while the box's content is taller than the box, so it scrolls (and keyboards need a way in). */
export function useOverflows(ref: RefObject<HTMLElement | null>): boolean {
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const check = () => setOverflows(box.scrollHeight > box.clientHeight);
    const observer = new ResizeObserver(check);
    observer.observe(box);
    for (const child of box.children) observer.observe(child);
    return () => observer.disconnect();
  }, [ref]);

  return overflows;
}

/** True while more than `threshold` px of scrollable content sits past the visible edge: below it, or to its right for `x`. */
export function useScrollMore(
  ref: RefObject<HTMLElement | null>,
  threshold = 24,
  axis: 'x' | 'y' = 'y',
): boolean {
  const [more, setMore] = useState(false);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const check = () => {
      const left =
        axis === 'x'
          ? box.scrollWidth - box.scrollLeft - box.clientWidth
          : box.scrollHeight - box.scrollTop - box.clientHeight;
      setMore(left > threshold);
    };
    check();
    box.addEventListener('scroll', check, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    observer?.observe(box);
    if (observer) for (const child of box.children) observer.observe(child);
    return () => {
      box.removeEventListener('scroll', check);
      observer?.disconnect();
    };
  }, [ref, threshold, axis]);

  return more;
}
