import type { CSSProperties, ReactNode } from 'react';
import type { PeriodId } from '@/lib/today/period';
import type { TodayImage } from '@/lib/today/types';
import styles from './TodayHero.module.css';
import { TodayPainting } from './TodayPainting';

export interface HeroPeriod {
  id: PeriodId;
  image: TodayImage;
  /** The hero text's colour on this painting. */
  ink: 'light' | 'dark';
}

interface TodayHeroProps {
  periods: readonly HeroPeriod[];
  /** Every greeting, in content order; CSS shows the one `data-today-greeting` names. */
  greetings: readonly string[];
  subtitle: string;
  dateLine: ReactNode;
}

const url = (src: string) => `url(${JSON.stringify(src)})`;

/**
 * Each period's painting and ink travel as custom properties; `html[data-today-period]` (set by the
 * pre-paint script, then by TodayPage) picks one, so only that painting is ever downloaded, and
 * only its 9:16 version on phones. Nothing here depends on the time, so the cached HTML is neutral.
 */
function periodVars(periods: readonly HeroPeriod[]): CSSProperties {
  const vars: Record<string, string> = {};
  for (const { id, image, ink } of periods) {
    const onLight = ink === 'dark';
    vars[`--paint-${id}`] = url(image.src);
    vars[`--paint-${id}-p`] = url(image.portrait ?? image.src);
    if (image.focal) vars[`--paint-${id}-pos`] = image.focal;
    if (image.base) vars[`--paint-${id}-base`] = image.base;
    vars[`--ink-${id}`] = onLight ? 'var(--ink)' : 'var(--on-art)';
    vars[`--shadow-${id}`] = onLight ? 'var(--today-shadow-on-light)' : 'var(--today-shadow-on-dark)';
    vars[`--top-${id}`] = onLight ? 'var(--today-top-on-light)' : 'var(--today-top-on-dark)';
    vars[`--mist-${id}`] = onLight ? 'var(--mist-on-light)' : 'var(--mist-on-dark)';
  }
  return vars as CSSProperties;
}

export function TodayHero({ periods, greetings, subtitle, dateLine }: TodayHeroProps) {
  return (
    <section className={styles.hero} style={periodVars(periods)} aria-labelledby="today-h">
      <div className={styles.paint} aria-hidden="true">
        <TodayPainting className={styles.layer} />
        <div className={styles.top} />
        <div className={styles.mist} />
      </div>
      <div className={styles.content}>
        <p className={styles.date}>{dateLine}</p>
        <h1 id="today-h" className={styles.greeting}>
          {greetings.map((greeting, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the index is what data-today-greeting names.
            <span key={i}>{greeting}</span>
          ))}
        </h1>
        <p className={styles.sub}>{subtitle}</p>
      </div>
    </section>
  );
}
