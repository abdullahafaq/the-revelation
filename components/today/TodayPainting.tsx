'use client';

import { useEffect, useRef } from 'react';

/** The board's hero parallax: the painting moves at 35% of the scroll. */
const DEPTH = 0.35;

export function TodayPainting({ className }: { className?: string | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (ref.current)
        ref.current.style.transform = `translate3d(0, ${(window.scrollY * DEPTH).toFixed(1)}px, 0)`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);
  return <div ref={ref} className={className} />;
}
