'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useSync } from '@/lib/account/SyncProvider';
import { type AccountCopy, offerLine, resultLine } from '@/lib/account/sync-text';
import { planSize, type SyncPlan } from '@/lib/progress/sync';
import { fill } from '@/lib/text/template';
import styles from './SyncSheet.module.css';

type Phase = 'offer' | 'working' | 'result';

/** A screen reader hears the count at most this often (and always the last), not on every write. */
const SPEAK_EVERY_MS = 1000;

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
  const [progress, setProgress] = useState({ n: 0, total: 0 });
  const [spoken, setSpoken] = useState('');
  const spokenAt = useRef(0);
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
    setProgress({ n: 0, total: shown ? planSize(shown) : 0 });
    setSpoken('');
    spokenAt.current = 0;
    const outcome = await bringAcross((n, total) => {
      setProgress({ n, total });
      const now = Date.now();
      if (n === total || now - spokenAt.current >= SPEAK_EVERY_MS) {
        spokenAt.current = now;
        setSpoken(fill(copy.syncProgress, { n, total }));
      }
    }).catch(() => null);
    setResult(resultLine(outcome?.result ?? null, outcome?.retry ?? 'later', copy));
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
      {/* The count shown moves with every write; the one read out moves at most once a second. */}
      <p className={styles.line} aria-live="polite">
        {working ? (
          <>
            <span aria-hidden="true" className={styles.count}>
              {fill(copy.syncProgress, progress)}
            </span>
            <span className="visually-hidden">{spoken}</span>
          </>
        ) : phase === 'result' ? (
          result
        ) : shown ? (
          offerLine(shown, copy)
        ) : null}
      </p>
    </Sheet>
  );
}
