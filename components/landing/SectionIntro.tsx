import type { ReactNode } from 'react';
import reveal from './Reveal.module.css';
import styles from './SectionIntro.module.css';

interface SectionIntroProps {
  id: string;
  eyebrow: string;
  heading: string;
  /** The heading's second, italic line. */
  emphasis: string;
  tone?: 'dark' | 'light';
  children?: ReactNode;
}

/** A landing section's centred eyebrow and two-line heading (the board's .rv-eyebrow + .rv-lh2). */
export function SectionIntro({ id, eyebrow, heading, emphasis, tone = 'dark', children }: SectionIntroProps) {
  return (
    <div className={[styles.intro, reveal.reveal].join(' ')}>
      <p className={styles.eyebrow} data-tone={tone}>
        {eyebrow}
      </p>
      <h2 id={id} className={styles.heading}>
        {heading}
        <br />
        <em>{emphasis}</em>
      </h2>
      {children}
    </div>
  );
}
