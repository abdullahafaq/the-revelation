'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Popover } from '@/components/ui/Popover';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { Tooltip } from '@/components/ui/Tooltip';
import styles from './Demo.module.css';

export interface OverlaysDemoText {
  openSheet: string;
  sheetTitle: string;
  sheetBody: string;
  close: string;
  showToast: string;
  toastMessage: string;
  undo: string;
  popoverTrigger: string;
  popoverBody: string;
  tooltipTrigger: string;
  tooltipText: string;
}

export function OverlaysDemo({ text }: { text: OverlaysDemoText }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <div className={styles.row}>
      <Button variant="glass" onClick={() => setOpen(true)}>
        {text.openSheet}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={text.sheetTitle} closeLabel={text.close}>
        <p className={styles.prose}>{text.sheetBody}</p>
      </Sheet>
      <Button
        variant="glass"
        onClick={() =>
          toast({ message: text.toastMessage, action: { label: text.undo, onAction: () => {} } })
        }
      >
        {text.showToast}
      </Button>
      <Popover label={text.popoverTrigger} trigger={text.popoverTrigger} triggerClassName={styles.trigger}>
        <p className={styles.prose}>{text.popoverBody}</p>
      </Popover>
      <Tooltip content={text.tooltipText}>
        <button type="button" className={styles.trigger}>
          {text.tooltipTrigger}
        </button>
      </Tooltip>
    </div>
  );
}
