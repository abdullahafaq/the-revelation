'use client';

import { useEffect } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import styles from './CoachTip.module.css';

interface CoachTipProps {
  label: string;
  text: string;
  /** The extra line for wide screens, where Tafsir opens the docked study panel; null on phones. */
  study: string | null;
  closeLabel: string;
  onClose(): void;
}

/**
 * The one-time tip a /welcome start leaves under the surah's hero, in the popover's ivory card.
 * It sits in the hero's flow, never over the Arabic, and closes with ✕ or Escape.
 */
export function CoachTip({ label, text, study, closeLabel, onClose }: CoachTipProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside className={styles.tip} aria-label={label}>
      <p className={styles.text}>
        {text}
        {study ? (
          <>
            {' '}
            <span className={styles.study}>{study}</span>
          </>
        ) : null}
      </p>
      <IconButton label={closeLabel} icon="close" className={styles.close} onClick={onClose} />
    </aside>
  );
}
