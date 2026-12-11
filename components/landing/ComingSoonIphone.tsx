import type { CSSProperties } from 'react';
import styles from './ComingSoonIphone.module.css';
import reveal from './Reveal.module.css';
import { SectionIntro } from './SectionIntro';

interface IphoneScreen {
  src: string;
  width: number;
  height: number;
  alt: string;
}

interface ComingSoonIphoneProps {
  id: string;
  eyebrow: string;
  heading: string;
  emphasis: string;
  lead: string;
  pill: string;
  screens: readonly IphoneScreen[];
}

/**
 * "Coming soon on iPhone" landing section (B2, D-136): pure-CSS iPhone mockups in a gentle
 * −6° / 0° / +6° fan displaying real app screenshots over the ivory surface.
 */
export function ComingSoonIphone({
  id,
  eyebrow,
  heading,
  emphasis,
  lead,
  pill,
  screens,
}: ComingSoonIphoneProps) {
  // Show 3 phones in a fan on desktop (left, centre forward, right); centre only on phones.
  const fan = screens.slice(0, 3);

  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.inner}>
        <div className={styles.header}>
          <SectionIntro id={id} eyebrow={eyebrow} heading={heading} emphasis={emphasis} tone="light" />
          <p className={[styles.lead, reveal.reveal].join(' ')}>{lead}</p>
          <div className={[styles.pillWrap, reveal.reveal].join(' ')}>
            <span className={styles.pill}>
              <span className={styles.pillDot} aria-hidden="true" />
              {pill}
            </span>
          </div>
        </div>

        <div className={styles.stage}>
          {fan.map((screen, index) => {
            const slot = index === 0 ? 'left' : index === 1 ? 'centre' : 'right';
            return (
              <div
                key={screen.src}
                className={[styles.slot, styles[slot], reveal.reveal].join(' ')}
                style={{ '--i': index } as CSSProperties}
              >
                <div className={styles.phone}>
                  <div className={styles.bezel}>
                    <span className={styles.island} aria-hidden="true" />
                    <img
                      src={screen.src}
                      alt={screen.alt}
                      width={screen.width}
                      height={screen.height}
                      className={styles.screen}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
