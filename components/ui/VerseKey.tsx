import { starPath } from '@/lib/ui/star';
import styles from './VerseKey.module.css';

export interface VerseKeyProps {
  number: number;
  label: string;
}

const STAR = starPath(12, 12, 11);
const arabicDigits = new Intl.NumberFormat('ar-EG', { useGrouping: false });

export function VerseKey({ number, label }: VerseKeyProps) {
  return (
    <span className={styles.key} role="img" aria-label={label}>
      <svg className={styles.star} viewBox="0 0 24 24" aria-hidden="true">
        <path d={STAR} />
      </svg>
      <span className={styles.number} lang="ar" aria-hidden="true">
        {arabicDigits.format(number)}
      </span>
    </span>
  );
}
