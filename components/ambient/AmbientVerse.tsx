'use client';

import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Verse } from '@/lib/qf/types';
import { ambientFontFit, largestFit } from '@/lib/reader/ambient';
import styles from './AmbientVerse.module.css';

interface AmbientVerseProps {
  /** The ayah being recited, or null while its page loads. */
  verse: Verse | null;
  before: Verse | null;
  after: Verse | null;
  showTranslation: boolean;
  arabicSize: number;
  translationSize: number;
  /** How bright the words are, 0 to 1 (Brightness). */
  opacity: number;
  label: string;
  /** Null once loading has failed and the prompt says so. */
  loadingText: string | null;
  /** The surah's name above the words. */
  heading: ReactNode;
  /** A play or try-again prompt below them, when one is needed. */
  prompt: ReactNode;
}

/** How much of the height a growing ayah may take; less when its neighbours want some. */
const GROW_ROOM = 0.62;
const GROW_ROOM_AROUND = 0.42;
const GROW_MAX = 1.8;

/** The text as shown: QF's words, or the whole ayah when it sent none. */
const arabicOf = (verse: Verse) =>
  verse.words.length > 0 ? verse.words.map((word) => word.text).join(' ') : verse.text;

/**
 * The ayah, its translation, and (when asked for) the ayahs around it. A neighbour shows only if all
 * of it fits in the space left, so Quran text is never cut; a long ayah scrolls in place (D-091).
 */
export function AmbientVerse(props: AmbientVerseProps) {
  const { verse, before, after } = props;
  const arabic = verse ? arabicOf(verse) : '';
  const translation = props.showTranslation ? (verse?.translation ?? '') : '';
  const fit = ambientFontFit(arabic.length, translation.length, props.arabicSize, props.translationSize);

  const stage = useRef<HTMLDivElement>(null);
  const centre = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const above = useRef<HTMLParagraphElement>(null);
  const below = useRef<HTMLParagraphElement>(null);
  const [room, setRoom] = useState({ above: false, below: false });

  // Where the words come from: the next ayah rises from below, the previous one comes from above.
  const number = verse?.number ?? 0;
  const last = useRef(number);
  const from = useRef(1);
  if (last.current !== number) {
    from.current = number < last.current ? -1 : 1;
    last.current = number;
  }

  const verseKey = verse?.key;
  useEffect(() => {
    if (verseKey && scroller.current) scroller.current.scrollTop = 0;
  }, [verseKey]);

  // A short ayah grows into the space it has, its translation with it, from the listener's own size.
  const crowded = before !== null || after !== null;
  const prompted = props.prompt !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: new words, sizes or neighbours change what fits.
  useLayoutEffect(() => {
    const outer = stage.current;
    const middle = centre.current;
    const box = scroller.current;
    if (!outer || !middle || !box) return;
    const grow = () => {
      const room = outer.clientHeight * (crowded ? GROW_ROOM_AROUND : GROW_ROOM);
      const fits = (scale: number) => {
        middle.style.setProperty('--grow', String(scale));
        // Never wider than its line either: a long word is never broken to fit.
        return middle.offsetHeight <= room && box.scrollWidth <= box.clientWidth;
      };
      middle.style.setProperty('--grow', String(largestFit(fits, GROW_MAX)));
    };
    grow();
    const observer = new ResizeObserver(() => requestAnimationFrame(grow));
    observer.observe(outer);
    let live = true;
    void document.fonts.ready.then(() => {
      if (live) grow();
    });
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [verseKey, translation, props.arabicSize, props.translationSize, crowded, prompted]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: new neighbours are new elements to watch.
  useLayoutEffect(() => {
    const outer = stage.current;
    const middle = centre.current;
    if (!outer || !middle || (!above.current && !below.current)) return;
    const measure = () => {
      const o = outer.getBoundingClientRect();
      const m = middle.getBoundingClientRect();
      const next = {
        above: above.current !== null && above.current.offsetHeight <= m.top - o.top,
        below: below.current !== null && below.current.offsetHeight <= o.bottom - m.bottom,
      };
      setRoom((was) => (was.above === next.above && was.below === next.below ? was : next));
    };
    measure();
    const observer = new ResizeObserver(() => requestAnimationFrame(measure));
    for (const el of [outer, middle, above.current, below.current]) if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [before?.key, after?.key, verseKey]);

  const neighbour = (other: Verse | null, side: 'above' | 'below') =>
    other ? (
      <p
        key={other.key}
        ref={side === 'above' ? above : below}
        lang="ar"
        dir="rtl"
        translate="no"
        aria-hidden="true"
        data-side={side}
        data-fits={room[side] || undefined}
        className={`${styles.neighbour} notranslate`}
      >
        {arabicOf(other)}
      </p>
    ) : null;

  return (
    <div ref={stage} className={styles.stage} style={{ opacity: props.opacity }}>
      <div
        ref={centre}
        className={styles.centre}
        data-glide={before || after ? '' : undefined}
        style={
          {
            '--ambient-ar-px': `${fit.arabicPx}px`,
            '--ambient-tr-px': `${fit.translationPx}px`,
            '--from': from.current,
          } as CSSProperties
        }
      >
        {neighbour(before, 'above')}
        {props.heading}
        <section
          ref={scroller}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region for long ayahs (e.g. 2:282) must be keyboard-reachable.
          tabIndex={0}
          aria-label={props.label}
          className={styles.scroller}
          data-long={fit.long || undefined}
        >
          {verse ? (
            <div key={verse.key} className={styles.ayah}>
              <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
                {arabic}
              </p>
              {translation ? (
                <p translate="no" className={`${styles.translation} notranslate`}>
                  {translation}
                </p>
              ) : null}
            </div>
          ) : props.loadingText ? (
            <p className={styles.loading}>{props.loadingText}</p>
          ) : null}
        </section>
        {props.prompt}
        {neighbour(after, 'below')}
      </div>
    </div>
  );
}
