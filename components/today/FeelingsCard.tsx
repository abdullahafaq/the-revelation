import Link from 'next/link';
import styles from './FeelingsCard.module.css';
import { TodayCard } from './TodayCard';

interface FeelingsCardProps {
  heading: string;
  line: string;
  feelings: readonly { slug: string; label: string; href: string }[];
}

/** How are you feeling? (board §6): each chip goes to that feeling's page (/feelings, M5). */
export function FeelingsCard({ heading, line, feelings }: FeelingsCardProps) {
  return (
    <TodayCard labelledBy="fe-h" index={7} className={styles.card}>
      <h2 id="fe-h" className={styles.heading}>
        {heading}
      </h2>
      <p className={styles.line}>{line}</p>
      <ul className={styles.chips}>
        {feelings.map((feeling) => (
          <li key={feeling.slug}>
            <Link href={feeling.href} className={styles.chip}>
              {feeling.label}
            </Link>
          </li>
        ))}
      </ul>
    </TodayCard>
  );
}
