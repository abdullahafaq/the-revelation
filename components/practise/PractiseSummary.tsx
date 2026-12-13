'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { mushafHref } from '@/lib/recite/passage';
import type { PractiseResult } from '@/lib/recite/practise-result';
import { formatElapsed, formatSlipReason } from '@/lib/recite/summary';
import { fill } from '@/lib/text/template';
import styles from './PractiseSummary.module.css';

interface PractiseSummaryProps {
  result: PractiseResult;
  nameOf(surah: number): string | undefined;
  copy: Record<string, string>;
  /** "Another question" after Test me, "Practise again" after the rest. */
  againLabel: string;
  onSlips(): void;
  onAgain(): void;
  onChoose(): void;
}

/** What the practice came to: four numbers, the verses to go over, and the next step. No score, no grade. */
export function PractiseSummary({
  result,
  nameOf,
  copy,
  againLabel,
  onSlips,
  onAgain,
  onChoose,
}: PractiseSummaryProps) {
  const { status } = useAccount();
  const progress = useProgress();
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const { slips } = result;
  const [first] = result.ayahs;

  const stats = [
    { value: result.clean, label: copy.statClean },
    { value: result.hesitated, label: copy.statHesitated },
    { value: slips.length, label: copy.statSlips },
    { value: formatElapsed(result.elapsedSeconds), label: copy.statTime },
  ];

  const save = async () => {
    const furthest = result.ayahs.filter((a) => a.outcome !== 'open').at(-1);
    if (!furthest) return;
    setSaved('saving');
    try {
      await progress.saveSession({
        surah: furthest.surah,
        ayah: furthest.ayah,
        at: new Date().toISOString(),
      });
      for (const slip of slips) await progress.setBookmark(slip.key, true);
      setSaved('saved');
    } catch {
      setSaved('error');
    }
  };

  return (
    <section className={styles.card}>
      <dl className={styles.stats}>
        {stats.map(({ value, label }) => (
          <div key={label} className={styles.stat}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {slips.length > 0 ? (
        <>
          <h2 className={styles.heading}>{copy.resultSlipsHeading}</h2>
          <ul className={styles.slips}>
            {slips.map((slip) => (
              <li key={slip.key}>
                <span className={styles.where}>
                  {fill(copy.passageOne ?? '', { surah: nameOf(slip.surah) ?? slip.surah, ayah: slip.ayah })}
                </span>
                <span className={styles.reason}>{formatSlipReason(slip.errorClass ?? '', copy)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {saved === 'error' ? (
        <p className={styles.error} role="alert">
          {copy.summarySaveFailed}
        </p>
      ) : null}

      <div className={styles.actions}>
        {slips.length > 0 ? (
          <button type="button" className={styles.primary} onClick={onSlips}>
            <Icon name="mic" size={16} />
            {copy.practiseSlips}
          </button>
        ) : null}
        <button type="button" className={slips.length > 0 ? styles.quiet : styles.primary} onClick={onAgain}>
          {slips.length > 0 ? null : <Icon name="mic" size={16} />}
          {againLabel}
        </button>
        {status === 'signed-in' && result.finished > 0 ? (
          <button
            type="button"
            className={styles.quiet}
            disabled={saved === 'saving' || saved === 'saved'}
            onClick={() => void save()}
          >
            <Icon name={saved === 'saved' ? 'check' : 'bookmark'} size={16} />
            {saved === 'saved' ? copy.summarySavedQuranId : copy.summarySaveQuranId}
          </button>
        ) : null}
        {first ? (
          <Link href={mushafHref(first)} className={styles.quiet}>
            {copy.openInMushaf}
          </Link>
        ) : null}
        <button type="button" className={styles.quiet} onClick={onChoose}>
          {copy.chooseAnother}
        </button>
      </div>
    </section>
  );
}
