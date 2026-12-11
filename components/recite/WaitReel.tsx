'use client';

import { useEffect, useState } from 'react';
import type { ReciteWaitItem } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './WaitReel.module.css';

interface WaitReelCopy {
  kicker: string;
  ayahKicker: string;
  factKicker: string;
}

interface WaitReelProps {
  items: readonly ReciteWaitItem[];
  copy: WaitReelCopy;
}

/** How long each card stays: long enough to read an ayah and its translation once, unhurried. */
const CARD_MS = 8000;

/**
 * While the listener downloads, ayahs about the Quran (from QF) alternate with short facts, so the
 * wait reads as something rather than a bar. Polite, never announced: it's ambient, not status.
 */
export function WaitReel({ items, copy }: WaitReelProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % items.length), CARD_MS);
    return () => window.clearInterval(timer);
  }, [items.length]);

  const item = items[index % Math.max(1, items.length)];
  if (!item) return null;

  return (
    <aside className={styles.reel} aria-label={copy.kicker}>
      <div key={index} className={styles.card}>
        {item.kind === 'ayah' ? (
          <>
            <p className={styles.kicker}>{fill(copy.ayahKicker, { key: item.key })}</p>
            <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
              {item.arabic}
            </p>
            <p translate="no" className={`${styles.text} notranslate`}>
              {item.translation}
            </p>
          </>
        ) : (
          <>
            <p className={styles.kicker}>{copy.factKicker}</p>
            <p className={styles.fact}>{item.text}</p>
          </>
        )}
      </div>
    </aside>
  );
}
