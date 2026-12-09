'use client';

import { type RefObject, useLayoutEffect, useState } from 'react';

export interface StageSize {
  width: number;
  height: number;
}

/**
 * The size of the box a screen sits in (the stage between the bars, marked `data-story-stage`), measured before the first
 * paint and kept current with one update per frame; null until then.
 */
export function useStageSize(inner: RefObject<HTMLElement | null>): StageSize | null {
  const [size, setSize] = useState<StageSize | null>(null);

  useLayoutEffect(() => {
    const stage = inner.current?.closest<HTMLElement>('[data-story-stage]');
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const next = { width: stage.clientWidth, height: stage.clientHeight };
      setSize((prev) => (prev?.width === next.width && prev.height === next.height ? prev : next));
    };
    measure();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(stage);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [inner]);

  return size;
}
