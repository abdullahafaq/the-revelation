'use client';

import { useRef } from 'react';
import { useTicker } from '@/lib/ui/motion';
import { LandingCard } from './LandingCard';
import reveal from './Reveal.module.css';
import styles from './WrappedCard.module.css';

interface Slide {
  value: string;
  line: string;
  image: { src: string; width: number; height: number };
}

interface WrappedCardProps {
  title: string;
  line: string;
  /** Says the demo phone isn't the reader's own year. */
  example: string;
  slides: Slide[];
}

const TICK_MS = 700;
const TICKS_PER_SLIDE = 4;

/** "Your year, wrapped": a phone-sized story card turning through three slides. */
export function WrappedCard({ title, line, example, slides }: WrappedCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const tick = useTicker(TICK_MS, ref);
  const index = Math.floor(tick / TICKS_PER_SLIDE) % slides.length;
  const slide = slides[index];

  return (
    <LandingCard title={title} line={line} index={4} className={styles.card}>
      <div className={styles.stage}>
        <div ref={ref} className={styles.phone} aria-hidden="true">
          {slide ? (
            <>
              {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
              <img
                className={styles.image}
                src={slide.image.src}
                width={slide.image.width}
                height={slide.image.height}
                alt=""
                loading="lazy"
                decoding="async"
              />
              <div className={styles.shade} />
              <div className={styles.bars}>
                {slides.map((s, i) => (
                  <span key={s.value} className={styles.bar} data-on={i <= index || undefined} />
                ))}
              </div>
              <div key={index} className={[styles.text, reveal.flip].join(' ')}>
                <span className={styles.value}>{slide.value}</span>
                <span className={styles.caption}>{slide.line}</span>
              </div>
            </>
          ) : null}
        </div>
        <p className={styles.example}>{example}</p>
      </div>
    </LandingCard>
  );
}
