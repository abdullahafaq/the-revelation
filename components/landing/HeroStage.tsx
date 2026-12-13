'use client';

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { setMotionPaused, useMotionPaused } from '@/lib/ui/motion';
import {
  HERO_ID,
  OPENED_KEY,
  OPENING_DONE,
  OPENING_STEPS,
  onSkipOpening,
  setOpeningPhase,
} from '@/lib/ui/opening';
import type { Star } from '@/lib/ui/stars';
import styles from './Hero.module.css';
import { StartButton } from './StartButton';

interface Picture {
  src: string;
  width: number;
  height: number;
}

export interface HeroStageProps {
  still: Picture & { portrait: string | undefined };
  word: Picture & { alt: string };
  bismillah: Picture & { alt: string };
  title: string;
  pitch: string;
  begin: { label: string; href: string };
  stars: Star[];
  labels: { scrollCue: string; pause: string; play: string };
  /** Where the scroll cue goes. */
  nextId: string;
}

const SCROLL_SKIP_PX = 4;
/** Scrolled this faint, the button counts as gone: no focus, no clicks. */
const GONE_BELOW = 0.05;
/** How much of the scroll the word block trails by, and how near it may drift to the scroll cue. */
const PARALLAX = 0.32;
const CUE_CLEARANCE_PX = 8;

function readOpened(): boolean {
  try {
    return window.localStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}

function markOpened(): void {
  try {
    window.localStorage.setItem(OPENED_KEY, '1');
  } catch {
    // Private mode can refuse storage; the opening then simply plays again next time.
  }
}

/** The landing hero: dawn painting, الوحي, light rings, and the opening sequence. */
export function HeroStage({
  still,
  word,
  bismillah,
  title,
  pitch,
  begin,
  stars,
  labels,
  nextId,
}: HeroStageProps) {
  const [phase, setPhase] = useState(0);
  const [instant, setInstant] = useState(false);
  const paused = useMotionPaused();
  const heroRef = useRef<HTMLElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const dawnRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const phaseRef = useRef(0);

  const go = useCallback((next: number) => {
    phaseRef.current = next;
    setPhase(next);
    setOpeningPhase(next);
  }, []);

  const skip = useCallback(() => {
    if (phaseRef.current >= OPENING_DONE) return;
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
    markOpened();
    go(OPENING_DONE);
  }, [go]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A reload mid-page or a link to #inside lands scrolled, with no scroll event to skip on.
    if (reduced || readOpened() || window.scrollY > SCROLL_SKIP_PX) {
      setInstant(true);
      go(OPENING_DONE);
      return;
    }
    const at = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
    for (const step of OPENING_STEPS) {
      at(step.at, () => {
        go(step.phase);
        if (step.phase === OPENING_DONE) markOpened();
      });
    }
    return () => {
      for (const id of timers.current) window.clearTimeout(id);
      timers.current = [];
    };
  }, [go]);

  useEffect(() => onSkipOpening(skip), [skip]);

  // Scrolling or any key skips the opening; scrolling also drives the word's parallax and the dawn.
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const onScroll = () => {
      if (window.scrollY > SCROLL_SKIP_PX) skip();
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const height = heroRef.current?.offsetHeight ?? window.innerHeight;
        if (dawnRef.current) dawnRef.current.style.opacity = String(Math.min(1, y / height));
        if (!reduced && wordRef.current) {
          const fadeEnd = height * 0.6;
          const shown = Math.max(0, 1 - y / fadeEnd);
          // On a short screen the block would slide under the cue, so it trails only as far as the gap.
          const bottom = wordRef.current.offsetTop + wordRef.current.offsetHeight;
          const gap = (cueRef.current?.offsetTop ?? height) - bottom - CUE_CLEARANCE_PX;
          const rate = Math.min(PARALLAX, Math.max(0, gap) / fadeEnd);
          wordRef.current.style.transform = `translateY(${(y * rate).toFixed(1)}px)`;
          wordRef.current.style.opacity = String(shown);
          wordRef.current.toggleAttribute('data-gone', shown < GONE_BELOW);
        }
      });
    };
    const onKey = () => skip();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      window.cancelAnimationFrame(frame);
    };
  }, [skip]);

  const togglePause = () => {
    if (!paused) {
      skip();
    }
    setMotionPaused(!paused);
  };

  const done = phase >= OPENING_DONE;

  return (
    <section
      ref={heroRef}
      id={HERO_ID}
      className={styles.hero}
      aria-labelledby="landing-hero"
      data-phase={phase}
      data-instant={instant || undefined}
    >
      <div className={styles.backdrop} aria-hidden="true">
        <picture>
          {still.portrait ? <source media="(max-width: 743px)" srcSet={still.portrait} /> : null}
          <img
            className={[styles.still, done ? styles.pushIn : ''].filter(Boolean).join(' ')}
            src={still.src}
            width={still.width}
            height={still.height}
            alt=""
            fetchPriority="high"
            loading="eager"
            decoding="async"
          />
        </picture>
      </div>

      <div className={styles.sky} aria-hidden="true">
        {stars.map((star, i) => (
          <span
            // Stars are fixed by their seed, so the index is a stable key.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above.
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
      <div className={styles.horizon} aria-hidden="true" />
      <div ref={dawnRef} className={styles.dawn} aria-hidden="true" />
      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.blend} aria-hidden="true" />
      <div className={styles.dark} aria-hidden="true" />
      <span className={styles.thread} aria-hidden="true" />

      <div ref={wordRef} className={styles.wordBlock}>
        <div className={styles.wordFrame}>
          <span className={styles.ripple} aria-hidden="true" />
          <span className={styles.ripple} aria-hidden="true" />
          <span className={styles.ripple} aria-hidden="true" />
          <span className={styles.halo} aria-hidden="true" />
          <span
            role="img"
            aria-label={word.alt}
            className={styles.word}
            style={{
              maskImage: `url(${word.src})`,
              WebkitMaskImage: `url(${word.src})`,
              aspectRatio: `${word.width} / ${word.height}`,
            }}
          />
        </div>
        <h1 id="landing-hero" className={styles.title}>
          {title}
        </h1>
        <p className={styles.pitch}>{pitch}</p>
        <div className={styles.begin}>
          <StartButton href={begin.href} iconEnd={<Icon name="arrow" size={16} />}>
            {begin.label}
          </StartButton>
        </div>
      </div>

      <div ref={cueRef} className={styles.cue}>
        <a href={`#${nextId}`} className={styles.cueButton} aria-label={labels.scrollCue} onClick={skip}>
          <Icon name="scroll" size={16} />
        </a>
        <span
          role="img"
          aria-label={bismillah.alt}
          className={styles.bismillah}
          style={{
            maskImage: `url(${bismillah.src})`,
            WebkitMaskImage: `url(${bismillah.src})`,
            aspectRatio: `${bismillah.width} / ${bismillah.height}`,
          }}
        />
      </div>

      <button
        type="button"
        className={styles.pause}
        aria-label={paused ? labels.play : labels.pause}
        aria-pressed={paused}
        onClick={togglePause}
      >
        <Icon name={paused ? 'play' : 'pause'} size={16} />
      </button>
    </section>
  );
}
