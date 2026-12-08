import type { ComponentProps } from 'react';
import styles from './AllYear.module.css';
import { AllYearCards } from './AllYearCards';
import { SectionIntro } from './SectionIntro';

interface AllYearProps extends ComponentProps<typeof AllYearCards> {
  id: string;
  eyebrow: string;
  heading: string;
  emphasis: string;
}

/** "All year": a daily portion and the Ramadan road, on ivory (Landing board §4). */
export function AllYear({ id, eyebrow, heading, emphasis, ...cards }: AllYearProps) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.inner}>
        <SectionIntro id={id} eyebrow={eyebrow} heading={heading} emphasis={emphasis} tone="light" />
        <AllYearCards {...cards} />
      </div>
    </section>
  );
}
