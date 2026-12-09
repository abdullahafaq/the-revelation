'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useSync } from '@/lib/account/SyncProvider';
import { type AccountCopy, offerLine, resultLine } from '@/lib/account/sync-text';
import type { SyncPlan } from '@/lib/progress/sync';
import styles from './SyncSheet.module.css';

type Phase = 'offer' | 'working' | 'result';

/**
 * Offers this device's progress to the account, once: offer → working → the result, shown here
 * (never as a toast, which would sit under the sheet) → closed. Every way out counts as offered.
 */
export function SyncSheet({ copy }: { copy: AccountCopy }) {
  const { sheetPlan, sheetOpen, closeSheet, bringAcross } = useSync();
  const [phase, setPhase] = useState<Phase>('offer');
  const [result, setResult] = useState('');
  // Kept after the sheet closes, so its text doesn't vanish while it slides away.
  const [shown, setShown] = useState<SyncPlan | null>(null);
  const footer = useRef<HTMLDivElement>(null);
  // Back to the offer as the sheet opens, in the same render, so it never shows an old result. Not
  // on close: the result stays while the sheet slides away instead of swapping under the reader.
  const [wasOpen, setWasOpen] = useState(sheetOpen);
  if (sheetOpen !== wasOpen) {
    setWasOpen(sheetOpen);
    if (sheetOpen) setPhase('offer');
  }

  useEffect(() => {
    if (sheetPlan) setShown(sheetPlan);
  }, [sheetPlan]);

  // The buttons the reader pressed are gone once the result shows: hand focus to Close.
  useEffect(() => {
    if (phase === 'result') footer.current?.querySelector('button')?.focus();
  }, [phase]);

  const bring = async () => {
    setPhase('working');
    const outcome = await bringAcross().catch(() => null);
    setResult(outcome ? resultLine(outcome, copy) : copy.syncResultNothing);
    setPhase('result');
  };

  const close = () => {
    if (phase !== 'working') closeSheet();
  };

  const working = phase === 'working';
  return (
    <Sheet
      open={sheetOpen}
      onClose={close}
      title={copy.syncTitle}
      closeLabel={copy.syncCloseButton}
      footer={
        <div ref={footer} className={styles.actions}>
          {phase === 'result' ? (
            <Button onClick={close}>{copy.syncCloseButton}</Button>
          ) : (
            <>
              <Button variant="glass" onClick={close} disabled={working}>
                {copy.syncNotNowButton}
              </Button>
              <Button onClick={() => void bring()} loading={working}>
                {copy.syncBringButton}
              </Button>
            </>
          )}
        </div>
      }
    >
      <p className={styles.line} aria-live="polite" aria-busy={working}>
        {phase === 'result' ? result : shown ? offerLine(shown, copy) : null}
      </p>
    </Sheet>
  );
}
