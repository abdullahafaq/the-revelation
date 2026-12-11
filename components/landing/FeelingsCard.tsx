'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { useTicker } from '@/lib/ui/motion';
import styles from './FeelingsCard.module.css';
import { LandingCard } from './LandingCard';
import reveal from './Reveal.module.css';

interface Feeling {
  slug: string;
  label: string;
  href: string;
  kicker: string;
  /** The ayah from QF, or null when QF couldn't be reached. */
  arabic: string | null;
  translation: string | null;
}

interface FeelingsCardProps {
  title: string;
  line: string;
  feelings: Feeling[];
}

const TICK_MS = 700;
const TICKS_PER_FEELING = 5;

/** "How are you feeling?": an ayah for each feeling in turn, and a chip to go to it. */
export function FeelingsCard({ title, line, feelings }: FeelingsCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const tick = useTicker(TICK_MS, ref);
  const index = Math.floor(tick / TICKS_PER_FEELING) % feelings.length;
  const current = feelings[index];

  return (
    <LandingCard title={title} line={line} index={3} className={styles.card}>
      <div ref={ref} className={styles.ayah}>
        {current ? (
          <div key={current.slug} className={[styles.ayahInner, reveal.film].join(' ')}>
            <span className={styles.kicker}>{current.kicker}</span>
            {current.arabic ? (
              <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
                {current.arabic}
              </p>
            ) : null}
            {current.translation ? (
              <p translate="no" className={`${styles.translation} notranslate`}>
                {current.translation}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className={styles.chips}>
        {feelings.map((feeling, i) => (
          <Link
            key={feeling.slug}
            href={feeling.href}
            className={styles.chip}
            data-on={i === index || undefined}
          >
            {feeling.label}
          </Link>
        ))}
      </div>
    </LandingCard>
  );
}
