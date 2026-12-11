'use client';

import { type CSSProperties, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useTicker } from '@/lib/ui/motion';
import { LandingCard } from './LandingCard';
import styles from './ReaderCard.module.css';

interface ReaderCardProps {
  title: string;
  line: string;
  kicker: string;
  /** The ayah's words from QF, or null when QF couldn't be reached (never typed by us). */
  words: string[] | null;
  translation: string | null;
  unavailable: string;
  time: string;
}

const TICK_MS = 700;
const BARS = 26;
const PLAYED_BARS = 9;
/** The board's waveform: a fixed pattern, not real audio. */
const WAVE = Array.from({ length: BARS }, (_, i) => ({
  height: 30 + Math.round(Math.abs(Math.sin(i * 1.7)) * 70),
  delay: (i * 70) % 900,
}));

/** "A reader made for listening": one ayah, a word lit at a time, over a still audio bar. */
export function ReaderCard({ title, line, kicker, words, translation, unavailable, time }: ReaderCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const tick = useTicker(TICK_MS, ref);
  // Two beats of rest after the last word, as in the board.
  const lit = words ? tick % (words.length + 2) : -1;

  return (
    <LandingCard title={title} line={line} index={1} className={styles.card} bodyClassName={styles.body}>
      <div ref={ref} className={styles.verse}>
        <span className={styles.kicker}>{kicker}</span>
        {words ? (
          <>
            <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
              {words.map((word, i) => (
                <span
                  // Words repeat within an ayah, so their position is the key.
                  // biome-ignore lint/suspicious/noArrayIndexKey: see above.
                  key={i}
                  className={styles.word}
                  data-state={i === lit ? 'now' : i < lit ? 'read' : undefined}
                >
                  {word}{' '}
                </span>
              ))}
            </p>
            <p translate="no" className={`${styles.translation} notranslate`}>
              {translation}
            </p>
          </>
        ) : (
          <p className={styles.unavailable}>{unavailable}</p>
        )}
      </div>
      <div className={styles.player} aria-hidden="true">
        <span className={styles.playButton}>
          <Icon name="pause" size={14} />
        </span>
        <span className={styles.wave}>
          {WAVE.map((bar, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed pattern of bars.
              key={i}
              className={styles.bar}
              data-played={i < PLAYED_BARS || undefined}
              style={{ height: `${bar.height}%`, animationDelay: `${bar.delay}ms` } as CSSProperties}
            />
          ))}
        </span>
        <span className={styles.time}>{time}</span>
      </div>
    </LandingCard>
  );
}
