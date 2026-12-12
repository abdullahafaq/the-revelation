'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { ReaderImage } from '@/lib/reader/types';
import styles from './ReaderHero.module.css';

interface ReaderHeroProps {
  image: ReaderImage;
  nameArabic: string;
  title: string;
  facts: string;
  storyLine: string | null;
  listenLabel: string;
  playing: boolean;
  onListen(): void;
  /** Only surahs with "behind" paragraphs get the story button (owner, 8 Dec). */
  story: { label: string; onOpen(): void } | null;
  info: { label: string; onOpen(): void };
  /** Opens ambient mode from the top of the page, not only from the reader bar once scrolled. */
  ambient: { label: string; onOpen(): void };
  /** "Continue from 68:12 →" when the last session stopped part-way through this surah. */
  resume: { label: string; onResume(): void } | null;
  /** The one-time coach tip under the buttons, after a /welcome start. */
  tip: ReactNode;
}

/** How far the painting drifts behind the text as the page scrolls (board: y × 0.3, to 900px). */
const PARALLAX = 0.3;
const PARALLAX_MAX = 900;

/** Board §1: the surah's painting, sharp, fading into the page, with its name and story on it. */
export function ReaderHero(props: ReaderHeroProps) {
  const paint = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = Math.min(window.scrollY, PARALLAX_MAX) * PARALLAX;
        paint.current?.style.setProperty('transform', `translate3d(0, ${y.toFixed(1)}px, 0)`);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const { image } = props;
  return (
    <header className={styles.hero}>
      <div
        className={styles.art}
        aria-hidden="true"
        style={image.base ? { backgroundColor: image.base } : undefined}
      >
        <div ref={paint} className={styles.paint}>
          <picture>
            {image.portrait ? <source media="(max-width: 743px)" srcSet={image.portrait} /> : null}
            <img
              src={image.src}
              alt=""
              width={image.width}
              height={image.height}
              className={styles.image}
              style={image.focal ? { objectPosition: image.focal } : undefined}
              fetchPriority="high"
              decoding="async"
            />
          </picture>
        </div>
        <div className={styles.scrim} />
        <div className={styles.mist} />
      </div>
      <div className={styles.content}>
        <span lang="ar" dir="rtl" aria-hidden="true" className={styles.name}>
          {props.nameArabic}
        </span>
        <h1 id="surah-title" className={styles.title}>
          {props.title}
        </h1>
        <p className={styles.facts}>{props.facts}</p>
        {props.storyLine ? <p className={styles.story}>{props.storyLine}</p> : null}
        <div className={styles.actions}>
          <Button
            variant="primary"
            tone="art"
            icon={<Icon name={props.playing ? 'pause' : 'play'} size={13} />}
            onClick={props.onListen}
          >
            {props.listenLabel}
          </Button>
          <Button
            variant="glass"
            tone="art"
            icon={<Icon name="ambient" size={14} />}
            onClick={props.ambient.onOpen}
          >
            {props.ambient.label}
          </Button>
          {props.story ? (
            <Button variant="glass" tone="art" onClick={props.story.onOpen}>
              {props.story.label}
            </Button>
          ) : null}
          <Button variant="link" tone="art" className={styles.info} onClick={props.info.onOpen}>
            {props.info.label}
          </Button>
        </div>
        {props.tip}
        {props.resume ? (
          <button type="button" className={styles.resume} onClick={props.resume.onResume}>
            {props.resume.label}
          </button>
        ) : null}
      </div>
    </header>
  );
}
