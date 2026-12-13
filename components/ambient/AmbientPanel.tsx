'use client';

import { type ReactNode, type Ref, useEffect, useId, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useFocusReturn } from '@/lib/ui/use-focus-return';
import styles from './AmbientPanel.module.css';

interface AmbientPanelProps {
  id: string;
  title: string;
  closeLabel: string;
  onClose(): void;
  panelRef: Ref<HTMLElement>;
  /** Stands in the title's place (tabs); the title is then only heard. */
  header?: ReactNode;
  /** Up next opens under its button at the top; the rest rise from the bar. */
  from?: 'top' | 'bar';
  children: ReactNode;
}

/**
 * A calm side panel inside ambient (a bottom sheet on phones) that scrolls within the screen. The
 * recitation keeps playing behind it; focus moves in when it opens and back to its button after.
 */
export function AmbientPanel({
  id,
  title,
  closeLabel,
  onClose,
  panelRef,
  header,
  from = 'bar',
  children,
}: AmbientPanelProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useFocusReturn();
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section ref={panelRef} id={id} aria-labelledby={titleId} className={styles.panel} data-from={from}>
      <header className={styles.head}>
        <h2 id={titleId} className={header ? 'visually-hidden' : styles.title}>
          {title}
        </h2>
        {header}
        <button
          ref={closeRef}
          type="button"
          className={styles.close}
          aria-label={closeLabel}
          onClick={onClose}
        >
          <Icon name="close" size={16} />
        </button>
      </header>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a long passage must scroll by keyboard too. */}
      <div className={styles.body} tabIndex={0}>
        {children}
      </div>
    </section>
  );
}
