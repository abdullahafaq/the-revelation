'use client';

import Link from 'next/link';
import { Kicker } from './Kicker';
import styles from './ReviseTodayCard.module.css';

interface ReviseTodayCardProps {
  kicker: string;
  line: string;
  actionLabel: string;
  href: string;
}

export function ReviseTodayCard({ kicker, line, actionLabel, href }: ReviseTodayCardProps) {
  return (
    <section className={styles.card} aria-label={kicker}>
      <div className={styles.copy}>
        <Kicker tone="card">{kicker}</Kicker>
        <p className={styles.line}>{line}</p>
      </div>
      <Link href={href} className={styles.cta}>
        {actionLabel}
      </Link>
    </section>
  );
}
