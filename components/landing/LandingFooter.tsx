import type { CSSProperties } from 'react';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { Star } from '@/lib/ui/stars';
import styles from './LandingFooter.module.css';
import { ParallaxPainting } from './ParallaxPainting';
import reveal from './Reveal.module.css';

interface Picture {
  src: string;
  width: number;
  height: number;
}

interface LandingFooterProps {
  id: string;
  painting: Picture & { portrait: string | undefined };
  word: Picture & { alt: string };
  name: string;
  heading: string;
  cta: { label: string; href: string };
  stars: Star[];
}

const delay = (i: number) => ({ '--i': i }) as CSSProperties;

/** The painted ending: the sunset falls into the night, and الوحي mirrors the hero's اقرأ. */
export function LandingFooter({ id, painting, word, name, heading, cta, stars }: LandingFooterProps) {
  return (
    <>
      <div className={styles.sunset} aria-hidden="true" />
      {/* A div, not a section: a footer inside a section loses its contentinfo landmark, so the
          closing words get their own section beside it. */}
      <div className={styles.section}>
        <ParallaxPainting>
          <picture>
            {painting.portrait ? <source media="(max-width: 743px)" srcSet={painting.portrait} /> : null}
            <img
              className={styles.image}
              src={painting.src}
              width={painting.width}
              height={painting.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </picture>
        </ParallaxPainting>
        <div className={styles.sky} aria-hidden="true">
          {stars.map((star, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: stars are fixed by their seed.
              key={i}
              className={styles.star}
              style={
                {
                  left: `${star.x}%`,
                  top: `${star.y}%`,
                  '--star-size': `${star.size}px`,
                  '--glow': `${star.glow}px`,
                  animationDuration: `${star.duration}s`,
                  animationDelay: `${star.delay}s`,
                } as CSSProperties
              }
            />
          ))}
        </div>
        <div className={styles.topFade} aria-hidden="true" />
        <div className={styles.vignette} aria-hidden="true" />
        <div className={styles.bottomFade} aria-hidden="true" />

        <section className={styles.centre} aria-labelledby={id}>
          <div className={[styles.wordWrap, reveal.reveal].join(' ')} style={delay(0)}>
            <span className={styles.halo} aria-hidden="true" />
            {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
            <img
              className={styles.word}
              src={word.src}
              width={word.width}
              height={word.height}
              alt={word.alt}
              loading="lazy"
              decoding="async"
            />
          </div>
          <p className={[styles.name, reveal.reveal].join(' ')} style={delay(1)}>
            {name}
          </p>
          <h2 id={id} className={[styles.heading, reveal.reveal].join(' ')} style={delay(2)}>
            {heading}
          </h2>
          <Button
            href={cta.href}
            className={[styles.cta, reveal.reveal].join(' ')}
            iconEnd={<Icon name="arrow" size={16} />}
          >
            {cta.label}
          </Button>
        </section>
        <Footer painted />
      </div>
    </>
  );
}
