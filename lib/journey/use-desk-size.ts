'use client';

import { type RefObject, useEffect, useState } from 'react';

// The same switch as the CSS (approval change B): the sideways road from 768 px.
const DESK_QUERY = '(min-width: 768px)';

interface Size {
  width: number;
  height: number;
}

/**
 * The stage's size while the sideways road shows (null below 768 px), measured again on resize and
 * orientation change one frame after the last change (approval change C).
 */
export function useDeskSize(stageRef: RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const desk = window.matchMedia(DESK_QUERY);
    let frame = 0;
    const update = () => {
      const { width, height } = stage.getBoundingClientRect();
      setSize((before) => {
        if (!desk.matches) return null;
        return before?.width === width && before.height === height ? before : { width, height };
      });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(stage);
    desk.addEventListener('change', schedule);
    return () => {
      observer.disconnect();
      desk.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
    };
  }, [stageRef]);
  return size;
}
