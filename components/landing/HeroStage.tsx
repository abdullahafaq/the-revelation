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

interface Picture {
  src: string;
  width: number;
  height: number;
}

export interface HeroStageProps {
  still: Picture & { portrait: string | undefined };
  word: Picture & { alt: string };
  bismillah: Picture & { alt: string };
  intro: { src: string; type: string };
  loop: { src: string; type: string };
  title: string;
  stars: Star[];
  labels: { scrollCue: string; pause: string; play: string };
  /** Where the scroll cue goes. */
  nextId: string;
}

/** The intro plays during the dark opening only; the loop takes over once, then the still. */
type VideoStage = 'off' | 'intro' | 'both' | 'loop' | 'fading';

/** The loop hands over to the sharp still before its end; wide screens show its softness sooner. */
const WIDE_SCREEN = 1600;
const LOOP_FADE_AT = { wide: 3.8, normal: 8.6 };
const LOOP_STARTS_AT = 2550;
const INTRO_ENDS_AT = 4200;
const FADE_MS = 1300;
const SCROLL_SKIP_PX = 4;
/** The board never plays video on phones: the still and the drawn sequence are enough. */
const VIDEO_MIN_WIDTH = 744;

function readOpened(): boolean {
  try {
    return window.sessionStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}

function markOpened(): void {
  try {
    window.sessionStorage.setItem(OPENED_KEY, '1');
  } catch {
    // Private mode can refuse storage; the opening then simply plays again next time.
  }
}

/** The landing hero: desert night, اقرأ, light rings, and the opening sequence (Landing board). */
export function HeroStage({
  still,
  word,
  bismillah,
  intro,
  loop,
  title,
  stars,
  labels,
  nextId,
}: HeroStageProps) {
  const [phase, setPhase] = useState(0);
  const [video, setVideo] = useState<VideoStage>('off');
  const [instant, setInstant] = useState(false);
  const paused = useMotionPaused();
  const heroRef = useRef<HTMLElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const dawnRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLVideoElement>(null);
  const loopRef = useRef<HTMLVideoElement>(null);
  const timers = useRef<number[]>([]);
  const phaseRef = useRef(0);
  const stilled = useRef(false);

  const go = useCallback((next: number) => {
    phaseRef.current = next;
    setPhase(next);
    setOpeningPhase(next);
  }, []);

  const stopVideos = useCallback(() => {
    for (const element of [introRef.current, loopRef.current]) element?.pause();
    setVideo('off');
  }, []);

  /** Hand over to the still: at once (skip, error) or with the board's cross-fade. */
  const toStill = useCallback(
    (now: boolean) => {
      if (stilled.current) return;
      stilled.current = true;
      if (now) return stopVideos();
      setVideo('fading');
      timers.current.push(window.setTimeout(stopVideos, FADE_MS));
    },
    [stopVideos],
  );

  const skip = useCallback(() => {
    if (phaseRef.current >= OPENING_DONE) return;
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
    markOpened();
    toStill(true);
    go(OPENING_DONE);
  }, [go, toStill]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A reload mid-page or a link to #years lands scrolled, with no scroll event to skip on.
    if (reduced || readOpened() || window.scrollY > SCROLL_SKIP_PX) {
      setInstant(true);
      stilled.current = true;
      go(OPENING_DONE);
      return;
    }
    const at = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
    if (window.innerWidth >= VIDEO_MIN_WIDTH) {
      setVideo('intro');
      at(700, () => void introRef.current?.play().catch(() => toStill(true)));
      at(LOOP_STARTS_AT, () => {
        const element = loopRef.current;
        if (element) {
          element.currentTime = 0;
          void element.play().catch(() => toStill(true));
        }
        setVideo((stage) => (stage === 'intro' ? 'both' : stage));
      });
      at(INTRO_ENDS_AT, () => {
        introRef.current?.pause();
        setVideo((stage) => (stage === 'both' ? 'loop' : stage));
      });
    } else {
      stilled.current = true;
    }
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
  }, [go, toStill]);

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
          wordRef.current.style.transform = `translateY(${(y * 0.32).toFixed(1)}px)`;
          wordRef.current.style.opacity = String(Math.max(0, 1 - y / (height * 0.6)));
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

  // The loop hands over to the still near its end (decision 20: the clips are soft full-screen).
  useEffect(() => {
    const element = loopRef.current;
    if (!element || video === 'off') return;
    const fadeAt = window.innerWidth > WIDE_SCREEN ? LOOP_FADE_AT.wide : LOOP_FADE_AT.normal;
    const onTime = () => {
      if (element.currentTime >= fadeAt) toStill(false);
    };
    const onEnd = () => toStill(false);
    element.addEventListener('timeupdate', onTime);
    element.addEventListener('ended', onEnd);
    return () => {
      element.removeEventListener('timeupdate', onTime);
      element.removeEventListener('ended', onEnd);
    };
  }, [video, toStill]);

  const togglePause = () => {
    if (!paused) {
      skip();
      toStill(true);
    }
    setMotionPaused(!paused);
  };

  const showVideo = video !== 'off';
  const done = phase >= OPENING_DONE;

  return (
    <section
      ref={heroRef}
      id={HERO_ID}
      className={styles.hero}
      aria-labelledby="landing-hero"
      data-phase={phase}
      data-video={video}
      data-instant={instant || undefined}
    >
      <div className={styles.backdrop} aria-hidden="true">
        <picture>
          {still.portrait ? <source media="(max-width: 743px)" srcSet={still.portrait} /> : null}
          <img
            className={[styles.still, done && !showVideo ? styles.pushIn : ''].filter(Boolean).join(' ')}
            src={still.src}
            width={still.width}
            height={still.height}
            alt=""
            fetchPriority="high"
            loading="eager"
            decoding="async"
          />
        </picture>
        {showVideo ? (
          <>
            <video
              ref={introRef}
              className={styles.intro}
              muted
              playsInline
              preload="auto"
              onError={() => toStill(true)}
            >
              <source src={intro.src} type={intro.type} />
            </video>
            <video
              ref={loopRef}
              className={styles.loop}
              muted
              playsInline
              preload="auto"
              onError={() => toStill(true)}
            >
              <source src={loop.src} type={loop.type} />
            </video>
            <svg className={styles.grain} width="100%" height="100%" aria-hidden="true">
              <filter id="landing-grain">
                <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} stitchTiles="stitch" />
                <feColorMatrix type="saturate" values="0" />
              </filter>
              <rect width="100%" height="100%" filter="url(#landing-grain)" />
            </svg>
          </>
        ) : null}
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
          {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
          <img
            className={styles.word}
            src={word.src}
            width={word.width}
            height={word.height}
            alt={word.alt}
            decoding="async"
          />
        </div>
        <h1 id="landing-hero" className={styles.title}>
          {title}
        </h1>
      </div>

      <div className={styles.cue}>
        <a href={`#${nextId}`} className={styles.cueButton} aria-label={labels.scrollCue} onClick={skip}>
          <Icon name="scroll" size={16} />
        </a>
        {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
        <img
          className={styles.bismillah}
          src={bismillah.src}
          width={bismillah.width}
          height={bismillah.height}
          alt={bismillah.alt}
          loading="lazy"
          decoding="async"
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
