'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import styles from './LandingFooter.module.css';

/** The footer's painting drifts up slowly as the page reaches it (Landing board: 8% of the scroll). */
const RATE = 0.08;

export function ParallaxPainting({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const node = ref.current;
      const section = node?.parentElement;
      if (!node || !section) return;
      const into = window.innerHeight - section.getBoundingClientRect().top;
      if (into > 0) node.style.transform = `translateY(${(-into * RATE).toFixed(1)}px)`;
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
  return (
    <div ref={ref} className={styles.painting} aria-hidden="true">
      {children}
    </div>
  );
}
