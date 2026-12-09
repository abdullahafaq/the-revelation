'use client';

import { useEffect, useRef } from 'react';
import styles from './MeasureProbes.module.css';
import stopStyles from './RoadStops.module.css';
import signStyles from './Signpost.module.css';

/** Text widths in the fonts the road's labels and signposts actually render in. */
export interface TextMeasure {
  name: (text: string) => number;
  arabic: (text: string) => number;
  /** The Arabic name on its own line, as the road down the page shows it. */
  arabicLine: (text: string) => number;
  sign: (text: string) => number;
  signArabic: (text: string) => number;
}

function measurer(el: Element | null, ctx: CanvasRenderingContext2D): (text: string) => number {
  // Read at each layout, as label sizes change across 768 px. Built from the longhands: the `font`
  // shorthand reads as "" when a font-variant-* is set.
  return (text) => {
    const cs = el ? getComputedStyle(el) : null;
    ctx.font = cs ? `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}` : '';
    return ctx.measureText(text).width;
  };
}

/**
 * Hidden samples of each label font. Once the fonts are in (and again whenever more arrive, such as
 * the Arabic face), it hands the page a measurer, so stop labels are laid out at their real width.
 */
interface MeasureProbesProps {
  /** Any Latin and Arabic text, so each sample's font face is requested and fonts.ready waits for it. */
  latin: string;
  arabic: string;
  onMeasure: (measure: TextMeasure) => void;
}

export function MeasureProbes({ latin, arabic: arabicText, onMeasure }: MeasureProbesProps) {
  const name = useRef<HTMLSpanElement>(null);
  const arabic = useRef<HTMLSpanElement>(null);
  const arabicLine = useRef<HTMLSpanElement>(null);
  const sign = useRef<HTMLSpanElement>(null);
  const signArabic = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return;
    let live = true;
    const report = () => {
      if (!live) return;
      onMeasure({
        name: measurer(name.current, ctx),
        arabic: measurer(arabic.current, ctx),
        arabicLine: measurer(arabicLine.current, ctx),
        sign: measurer(sign.current, ctx),
        signArabic: measurer(signArabic.current, ctx),
      });
    };
    void document.fonts.ready.then(report);
    document.fonts.addEventListener('loadingdone', report);
    return () => {
      live = false;
      document.fonts.removeEventListener('loadingdone', report);
    };
  }, [onMeasure]);

  return (
    <span className={styles.probes} aria-hidden="true">
      <span ref={name} className={stopStyles.name}>
        {latin}
      </span>
      <span ref={arabic} lang="ar" dir="rtl" className={stopStyles.arabic}>
        {arabicText}
      </span>
      <span ref={arabicLine} lang="ar" dir="rtl" className={stopStyles.arLine}>
        {arabicText}
      </span>
      <span ref={sign} className={signStyles.name}>
        {latin}
      </span>
      <span ref={signArabic} lang="ar" dir="rtl" className={`${signStyles.name} ${signStyles.arabic}`}>
        {arabicText}
      </span>
    </span>
  );
}
