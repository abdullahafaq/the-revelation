'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { type CountsCopy, countsText, type DeviceCounts } from '@/lib/profile/delete-data';
import styles from './DeleteDataSheet.module.css';

export interface DeleteDataSheetCopy extends CountsCopy {
  title: string;
  /** Said instead of the counts when they couldn't be read. */
  sub: string;
  quranIdLine: string;
  deleteButton: string;
  keepButton: string;
  close: string;
}

interface DeleteDataSheetProps {
  open: boolean;
  counts: DeviceCounts | null;
  failed: boolean;
  signedIn: boolean;
  copy: DeleteDataSheetCopy;
  /** Locale the counts are written in, from content. */
  locale: string;
  loadingLabel: string;
  onKeep(): void;
  onDelete(): void;
  onClosed(): void;
}

/**
 * The confirm before this device's data goes: what it holds, and signed in, that Quran ID keeps
 * its own. Keep it takes the focus; Escape, the backdrop and Close all keep it too.
 */
export function DeleteDataSheet({
  open,
  counts,
  failed,
  signedIn,
  copy,
  locale,
  loadingLabel,
  onKeep,
  onDelete,
  onClosed,
}: DeleteDataSheetProps) {
  const actions = useRef<HTMLDivElement>(null);

  // After the Sheet's own showModal, which focuses its first button (Close).
  useEffect(() => {
    if (open) actions.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [open]);

  const counting = counts === null && !failed;
  return (
    <Sheet
      open={open}
      onClose={onKeep}
      onClosed={onClosed}
      title={copy.title}
      closeLabel={copy.close}
      footer={
        <div ref={actions} className={styles.actions}>
          <Button variant="glass" onClick={onKeep}>
            {copy.keepButton}
          </Button>
          <Button onClick={onDelete}>{copy.deleteButton}</Button>
        </div>
      }
    >
      <p className={styles.line} aria-busy={counting}>
        {counts ? (
          countsText(counts, copy, locale)
        ) : failed ? (
          copy.sub
        ) : (
          <>
            <span className="visually-hidden">{loadingLabel}</span>
            <Skeleton shape="text" className={styles.ghost} />
          </>
        )}
      </p>
      {signedIn ? <p className={styles.line}>{copy.quranIdLine}</p> : null}
    </Sheet>
  );
}
