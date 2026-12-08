import type { CSSProperties } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import styles from './BuiltWithCare.module.css';
import reveal from './Reveal.module.css';
import { SectionIntro } from './SectionIntro';

interface BuiltWithCareProps {
  id: string;
  eyebrow: string;
  heading: string;
  emphasis: string;
  promises: { icon: IconName; title: string; text: string }[];
  report: { prompt: string; label: string; href: string };
}

/** "Built with care": four promises and a way to report a mistake (Landing board §5). */
export function BuiltWithCare({ id, eyebrow, heading, emphasis, promises, report }: BuiltWithCareProps) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.inner}>
        <SectionIntro id={id} eyebrow={eyebrow} heading={heading} emphasis={emphasis} tone="light" />
        <div className={styles.grid}>
          {promises.map((promise, i) => (
            <div
              key={promise.title}
              className={[styles.card, reveal.reveal].join(' ')}
              style={{ '--i': i } as CSSProperties}
            >
              <span className={styles.icon}>
                <Icon name={promise.icon} size={24} />
              </span>
              <h3 className={styles.title}>{promise.title}</h3>
              <p className={styles.text}>{promise.text}</p>
            </div>
          ))}
        </div>
        <p className={[styles.report, reveal.reveal].join(' ')}>
          {report.prompt}{' '}
          <a href={report.href} className={styles.reportLink} rel="noopener noreferrer">
            {report.label} <span aria-hidden="true">→</span>
          </a>
        </p>
      </div>
    </section>
  );
}
