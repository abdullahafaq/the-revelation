'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import {
  dissolveAmount,
  easeOutCubic,
  stopIndex,
  stopProgress,
  timelinePercent,
  yearPercent,
} from '@/lib/ui/years';
import reveal from './Reveal.module.css';
import styles from './TwentyThreeYears.module.css';

interface Stop {
  year: number;
  title: string;
  place: string;
  text: string;
  image: { src: string; portrait: string | undefined; width: number; height: number };
  position: string;
  mobilePosition: string;
  side: 'left' | 'right';
  /** Accessible names for the stop's timeline dot. */
  markLabel: string;
  markLabelCurrent: string;
}

export interface TwentyThreeYearsProps {
  id: string;
  heading: string;
  timelineLabel: string;
  stops: Stop[];
  stats: { value: number; label: string }[];
  statsSummary: string;
  walk: { label: string; href: string };
}

const COUNT_MS = 1400;

/** Counts 0 → 1 once the last stop shows, and finishes even if the reader scrolls away meanwhile. */
function useCountUp(active: boolean): number {
  const [progress, setProgress] = useState(0);
  const frame = useRef(0);
  const started = useRef(false);
  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      setProgress(easeOutCubic(t));
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [active]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return progress;
}

/**
 * The 23 years: five paintings on a pinned stage, walked by scrolling (Landing board §3). Both
 * layouts are rendered and CSS shows one, so reduced motion never swaps them after hydration.
 */
export function TwentyThreeYears(props: TwentyThreeYearsProps) {
  return (
    <div id={props.id} className={styles.years}>
      <div className={styles.motion}>
        <Pinned {...props} />
      </div>
      <div className={styles.still}>
        <Stacked {...props} />
      </div>
    </div>
  );
}

function Pinned({ id, heading, timelineLabel, stops, stats, walk }: TwentyThreeYearsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const years = stops.map((stop) => stop.year);
  const index = stopIndex(progress, stops.length);
  const dissolve = dissolveAmount(progress);
  const last = index === stops.length - 1;
  const count = useCountUp(last);
  const current = stops[index];

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      setProgress(Math.round(Math.min(1, Math.max(0, -rect.top / travel)) * 300) / 300);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const goTo = (stop: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const travel = section.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + stopProgress(stop, stops.length) * travel, behavior: 'smooth' });
  };

  return (
    <section ref={sectionRef} className={styles.pinned} aria-labelledby={`${id}-heading`}>
      <div className={styles.stage}>
        {stops.map((stop, i) => (
          <picture key={stop.year}>
            {stop.image.portrait ? <source media="(max-width: 743px)" srcSet={stop.image.portrait} /> : null}
            <img
              className={styles.painting}
              data-on={i === index || undefined}
              src={stop.image.src}
              width={stop.image.width}
              height={stop.image.height}
              alt=""
              loading="lazy"
              decoding="async"
              style={{ '--pos': stop.position, '--pos-m': stop.mobilePosition } as CSSProperties}
            />
          </picture>
        ))}
        <div className={styles.shade} data-side={current?.side} aria-hidden="true" />
        <div className={styles.dissolve} style={{ height: `${dissolve * 150}%` }} aria-hidden="true" />
        <div
          className={styles.content}
          style={{
            opacity: Math.max(0, 1 - dissolve * 1.6),
            visibility: dissolve > 0.7 ? 'hidden' : 'visible',
          }}
        >
          <div className={styles.inner}>
            <h2 id={`${id}-heading`} className="visually-hidden">
              {heading}
            </h2>
            {current ? (
              // The dots change the caption without moving focus, so it is announced.
              <div className={styles.captionRow} data-side={current.side} aria-live="polite">
                <div key={index} className={[styles.caption, reveal.film].join(' ')}>
                  <p className={styles.captionTitle}>
                    <span className={styles.year}>{current.year}</span> · {current.title}
                  </p>
                  <p className={styles.captionText}>{current.text}</p>
                  {last ? (
                    <div className={styles.finale}>
                      <Button href={walk.href} iconEnd={<Icon name="arrow" size={16} />}>
                        {walk.label}
                      </Button>
                      <div className={styles.stats}>
                        {stats.map((stat) => (
                          <div key={stat.label} className={styles.stat}>
                            <span className={styles.statValue}>{Math.round(stat.value * count)}</span>
                            <span className={styles.statLabel}>{stat.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
            {/* biome-ignore lint/a11y/useSemanticElements: a labelled set of jump buttons, not form fields, so not a fieldset. */}
            <div role="group" aria-label={timelineLabel} className={styles.timeline}>
              <div className={styles.track} aria-hidden="true" />
              <div
                className={styles.fill}
                style={{ width: `${timelinePercent(progress, years)}%` }}
                aria-hidden="true"
              />
              {stops.map((stop, i) => (
                <button
                  key={stop.year}
                  type="button"
                  className={styles.mark}
                  data-state={i === index ? 'now' : i < index ? 'past' : undefined}
                  data-edge={i === 0 ? 'start' : i === stops.length - 1 ? 'end' : undefined}
                  aria-label={i === index ? stop.markLabelCurrent : stop.markLabel}
                  aria-current={i === index ? 'step' : undefined}
                  style={{ left: `${yearPercent(stop.year, years)}%` }}
                  onClick={() => goTo(i)}
                >
                  <span className={styles.dot} />
                  <span className={styles.markYear}>{stop.year}</span>{' '}
                  <span className={styles.markPlace}>{stop.place}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className={styles.topFade} aria-hidden="true" />
    </section>
  );
}

/** Reduced motion: the five paintings one after another, no pinning or count-up. */
function Stacked({ id, heading, stops, statsSummary, walk }: TwentyThreeYearsProps) {
  return (
    <section className={styles.stacked} aria-labelledby={`${id}-stacked-heading`}>
      <h2 id={`${id}-stacked-heading`} className="visually-hidden">
        {heading}
      </h2>
      {stops.map((stop, i) => (
        <div key={stop.year} className={styles.panel}>
          <picture>
            {stop.image.portrait ? <source media="(max-width: 743px)" srcSet={stop.image.portrait} /> : null}
            <img
              className={styles.panelPainting}
              src={stop.image.src}
              width={stop.image.width}
              height={stop.image.height}
              alt=""
              loading="lazy"
              decoding="async"
              style={{ '--pos': stop.position, '--pos-m': stop.mobilePosition } as CSSProperties}
            />
          </picture>
          <div className={styles.panelShade} aria-hidden="true" />
          <div className={styles.panelText}>
            <p className={styles.captionTitle}>
              <span className={styles.year}>{stop.year}</span> · {stop.title}
            </p>
            <p className={styles.captionText}>{stop.text}</p>
            {i === stops.length - 1 ? (
              <>
                <Button href={walk.href} className={styles.walk} iconEnd={<Icon name="arrow" size={16} />}>
                  {walk.label}
                </Button>
                <p className={styles.summary}>{statsSummary}</p>
              </>
            ) : null}
          </div>
        </div>
      ))}
      <div className={styles.stackFade} aria-hidden="true" />
    </section>
  );
}
