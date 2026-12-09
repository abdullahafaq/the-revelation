'use client';

import { type ReactNode, useRef } from 'react';
import { useOverflows } from '@/lib/ui/use-overflows';
import styles from './StoryScroll.module.css';

interface StoryScrollProps {
  /** The screen's own layout box inside the scroller. */
  className?: string | undefined;
  children: ReactNode;
}

/**
 * The stage between the bars, scrolling inside itself when a screen is too tall for it (Review
 * Focus 4). It becomes a tab stop only while it scrolls, so a keyboard can reach the hidden part.
 */
export function StoryScroll({ className, children }: StoryScrollProps) {
  const ref = useRef<HTMLDivElement>(null);
  const overflows = useOverflows(ref);
  return (
    <div ref={ref} className={styles.scroll} tabIndex={overflows ? 0 : undefined}>
      <div className={className}>{children}</div>
    </div>
  );
}
