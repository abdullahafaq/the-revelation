'use client';

import { type ReactNode, type Ref, useEffect, useId, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import styles from './AmbientPanel.module.css';

interface AmbientPanelProps {
  id: string;
  title: string;
  closeLabel: string;
  onClose(): void;
  panelRef: Ref<HTMLElement>;
  children: ReactNode;
}

/**
 * A calm side panel inside ambient (a bottom sheet on phones) that scrolls within the screen. The
 * recitation keeps playing behind it; focus moves in when it opens and back to its button after.
 */
export function AmbientPanel({ id, title, closeLabel, onClose, panelRef, children }: AmbientPanelProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      // Only if nothing else has taken the focus meanwhile (a press elsewhere in the player).
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected)
          opener.focus({ preventScroll: true });
      });
    };
  }, []);

  return (
    <section ref={panelRef} id={id} aria-labelledby={titleId} className={styles.panel}>
      <header className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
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
