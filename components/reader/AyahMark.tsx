import { starPath } from '@/lib/ui/star';
import styles from './AyahMark.module.css';

const STAR = starPath(12, 12, 11);
const ARABIC_DIGITS = new Intl.NumberFormat('ar-EG', { useGrouping: false });

/** The end-of-ayah ornament: the boards' 8-point star with the number in Arabic-Indic digits. */
export function AyahMark({ number }: { number: number }) {
  // Two- and three-digit numbers set smaller, so they stay inside the star.
  const digits = String(number).length;
  return (
    <span className={styles.mark} data-digits={digits > 1 ? digits : undefined} aria-hidden="true">
      <svg viewBox="0 0 24 24" className={styles.star} aria-hidden="true">
        <path d={STAR} />
      </svg>
      <span className={styles.number}>{ARABIC_DIGITS.format(number)}</span>
    </span>
  );
}
