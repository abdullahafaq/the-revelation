'use client';

import { type ReactNode, useRef } from 'react';
import { useScrollMore } from '@/lib/ui/use-overflows';
import styles from './FilterScroller.module.css';

interface FilterScrollerProps {
  label: string;
  children: ReactNode;
}

/** The index's filter chips: they wrap on desktop, and run as one sideways row to the screen edge on phones. */
export function FilterScroller({ label, children }: FilterScrollerProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const more = useScrollMore(scroller, 1, 'x');

  return (
    <fieldset className={styles.filters}>
      <legend className="visually-hidden">{label}</legend>
      <div ref={scroller} className={styles.scroller} data-more={more || undefined}>
        <div className={styles.chips}>{children}</div>
      </div>
    </fieldset>
  );
}
