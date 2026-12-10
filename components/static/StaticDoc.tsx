import type { ReactNode } from 'react';
import styles from './StaticDoc.module.css';

interface StaticDocProps {
  eyebrow: string;
  title: string;
  lead: string;
  children: ReactNode;
}

/** Simple editorial layout for static informational pages (/sources, /privacy). */
export function StaticDoc({ eyebrow, title, lead, children }: StaticDocProps) {
  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lead}>{lead}</p>
      </header>
      <div className={styles.body}>{children}</div>
    </article>
  );
}
