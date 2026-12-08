'use client';

import { useRef } from 'react';
import { useTicker } from '@/lib/ui/motion';
import { LandingCard } from './LandingCard';
import reveal from './Reveal.module.css';
import styles from './StoryCard.module.css';

interface StoryStep {
  kicker: string;
  title: string;
  text: string;
}

interface StoryCardProps {
  title: string;
  line: string;
  image: { src: string; width: number; height: number };
  steps: StoryStep[];
  source: string;
}

const TICK_MS = 700;
const TICKS_PER_STEP = 5;

/** "The story behind it": one surah's when, what and why, stepping every 3.5 s. */
export function StoryCard({ title, line, image, steps, source }: StoryCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const tick = useTicker(TICK_MS, ref);
  const index = Math.floor(tick / TICKS_PER_STEP) % steps.length;
  const step = steps[index];

  return (
    <LandingCard
      title={title}
      line={line}
      index={0}
      className={styles.card}
      bodyClassName={styles.body}
      backdrop={
        <>
          {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
          <img
            className={styles.painting}
            src={image.src}
            width={image.width}
            height={image.height}
            alt=""
            loading="lazy"
            decoding="async"
          />
          <div className={styles.shade} aria-hidden="true" />
        </>
      }
    >
      <div ref={ref} className={styles.panel}>
        <div className={styles.segments} aria-hidden="true">
          {steps.map((s, i) => (
            <span key={s.kicker} className={styles.segment} data-on={i <= index || undefined} />
          ))}
        </div>
        {step ? (
          <div key={index} className={[styles.step, reveal.film].join(' ')}>
            <span className={styles.kicker}>{step.kicker}</span>
            <span className={styles.stepTitle}>{step.title}</span>
            <span className={styles.text}>{step.text}</span>
            <span className={styles.source}>{source}</span>
          </div>
        ) : null}
      </div>
    </LandingCard>
  );
}
