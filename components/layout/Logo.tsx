import type { CSSProperties } from 'react';
import { starPath } from '@/lib/ui/star';
import styles from './Logo.module.css';

const OUTER = starPath(24, 26, 20.5);
const INNER = starPath(24, 26, 17.2);

interface LogoProps {
  /** The site's name: the wordmark text and the accessible name. */
  name: string;
  /** The mark is اقرأ in the star; it isn't translated, it is the logo. */
  mark: string;
  variant?: 'full' | 'mark';
  tone?: 'ink' | 'light';
  size?: number;
  className?: string | undefined;
}

/** The star with اقرأ and the wordmark (Logo board). Decorative text is hidden; the name is the label. */
export function Logo({ name, mark, variant = 'full', tone = 'ink', size = 36, className }: LogoProps) {
  const style = {
    '--logo-size': `${size}px`,
    '--logo-word': `${Math.round(size * 0.5)}px`,
    '--logo-gap': `${Math.round(size * 0.28)}px`,
  } as CSSProperties;
  return (
    <span
      role="img"
      aria-label={name}
      className={[styles.logo, tone === 'light' ? styles.light : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      <svg aria-hidden="true" viewBox="0 0 48 48" className={styles.mark} data-thin={size >= 30 || undefined}>
        <path d={OUTER} className={styles.star} />
        <path d={INNER} className={styles.inner} />
        <text x="24" y="31.6" lang="ar" direction="rtl" className={styles.word}>
          {mark}
        </text>
        <circle cx="24" cy="1.6" r="4.2" className={styles.halo} />
        <circle cx="24" cy="1.6" r="2.1" className={styles.dot} />
      </svg>
      {variant === 'full' ? (
        <span aria-hidden="true" className={styles.wordmark}>
          {name}
        </span>
      ) : null}
    </span>
  );
}
