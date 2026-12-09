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
