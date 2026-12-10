import type { CSSProperties } from 'react';
import styles from './Logo.module.css';

const MIN_MARK_SIZE = 24;

interface LogoProps {
  /** The site's name: the wordmark text and the accessible name. */
  name: string;
  variant?: 'full' | 'mark';
  tone?: 'ink' | 'light';
  /** Mark height in pixels (minimum 24). Wordmark size and gap scale from it per the brand spec. */
  size?: number;
  className?: string | undefined;
}

/** The Round 11 eight-pointed star mark with الوحي, paired with the HTML Fraunces wordmark. */
export function Logo({ name, variant = 'full', tone = 'ink', size = 36, className }: LogoProps) {
  const markSize = Math.max(MIN_MARK_SIZE, size);
  const src = tone === 'light' ? '/brand/logo-mark-knockout-ivory.svg' : '/brand/logo-mark.svg';
  const style = { '--logo-size': `${markSize}px` } as CSSProperties;

  return (
    <span
      className={[styles.logo, tone === 'light' ? styles.light : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {/* Rendered via <img> (never inlined) because every brand SVG shares the same internal mask id. */}
      {/* biome-ignore lint/performance/noImgElement: brand SVGs are served directly from public/brand/. */}
      <img
        src={src}
        alt={variant === 'mark' ? name : ''}
        width={markSize}
        height={markSize}
        className={styles.mark}
        decoding="async"
      />
      {variant === 'full' ? <span className={styles.wordmark}>{name}</span> : null}
    </span>
  );
}
