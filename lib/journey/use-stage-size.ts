'use client';

import { type RefObject, useEffect, useState } from 'react';

// The same switch as the CSS (approval change B): the sideways road from 768 px, the road down the page below.
const DESK_QUERY = '(min-width: 768px)';

export interface StageSize {
  width: number;
  /** 0 below 768 px, where the stage is as tall as the road. */
  height: number;
  /** The sideways road shows (768 px and up). */
  desk: boolean;
}

/**
 * The stage's size and which road it shows, measured again on resize and orientation change one
 * frame after the last change, crossing 768 px included (approval change C).
 */
export function useStageSize(stageRef: RefObject<HTMLElement | null>): StageSize | null {
  const [size, setSize] = useState<StageSize | null>(null);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const query = window.matchMedia(DESK_QUERY);
    let frame = 0;
    const update = () => {
      const desk = query.matches;
      // Below 768 px the stage grows with the road, which doesn't depend on its height.
      const { width, height: full } = stage.getBoundingClientRect();
      const height = desk ? full : 0;
      setSize((before) =>
        before?.width === width && before.height === height && before.desk === desk
          ? before
          : { width, height, desk },
      );
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(stage);
    query.addEventListener('change', schedule);
    return () => {
      observer.disconnect();
      query.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
    };
  }, [stageRef]);
  return size;
}
