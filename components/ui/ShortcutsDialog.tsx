'use client';

import { Fragment, useEffect, useId, useRef } from 'react';
import type { ShortcutsDialogData } from '@/lib/content/shortcuts';
import { Icon } from './Icon';
import styles from './ShortcutsDialog.module.css';

interface ShortcutsDialogProps {
  open: boolean;
  onClose(): void;
  data: ShortcutsDialogData;
}

/**
 * A small frosted-glass native `<dialog>` listing keyboard shortcuts (D-135).
 * Uses `showModal()` so the page behind is inert and Escape closes it natively.
 */
export function ShortcutsDialog({ open, onClose, data }: ShortcutsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const headingId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  // Unmounting an open dialog skips the browser's own focus return, so it is done here.
  useEffect(() => {
    if (!open) return;
    const opener = openerRef.current;
    return () => opener?.focus({ preventScroll: true });
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      className={styles.dialog}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div className={styles.panel}>
        <div className={styles.head}>
          <div>
            <p className={styles.kicker}>{data.kicker}</p>
            <h2 id={headingId} className={styles.title}>
              {data.title}
            </h2>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label={data.closeAria}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <dl className={styles.list}>
          {data.items.map((item) => (
            <div key={item.label} className={styles.row}>
              <dt className={styles.label}>{item.label}</dt>
              <dd className={styles.keys}>
                {item.keys.map((k, idx) => (
                  <Fragment key={k}>
                    {idx > 0 ? (
                      <span className={styles.sep} aria-hidden="true">
                        /
                      </span>
                    ) : null}
                    <kbd className={styles.kbd}>{k}</kbd>
                  </Fragment>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </dialog>
  );
}
