import styles from './ComingSoonIphone.module.css';
import reveal from './Reveal.module.css';
import { SectionIntro } from './SectionIntro';

interface IphonePicture {
  src: string;
  /** The single phone narrow screens get, where three would be too small to read. */
  portrait?: string | undefined;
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
  phones: IphonePicture;
}

/**
 * "Coming soon on iPhone" landing section (D-138, D-156): the app's design on three phones over the
 * ivory surface, one phone on narrow screens.
 */
export function ComingSoonIphone({
  id,
  eyebrow,
  heading,
  emphasis,
  lead,
  pill,
  phones,
}: ComingSoonIphoneProps) {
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

        <picture className={[styles.phones, reveal.reveal].join(' ')}>
          {phones.portrait ? <source media="(max-width: 743px)" srcSet={phones.portrait} /> : null}
          <img
            src={phones.src}
            alt={phones.alt}
            width={phones.width}
            height={phones.height}
            className={styles.image}
            loading="lazy"
            decoding="async"
          />
        </picture>
      </div>
    </section>
  );
}
