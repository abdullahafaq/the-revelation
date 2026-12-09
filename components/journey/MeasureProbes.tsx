'use client';

import { useEffect, useRef } from 'react';
import type { LabelMeasure } from '@/lib/journey/label-width';
import styles from './MeasureProbes.module.css';
import stopStyles from './RoadStops.module.css';
import signStyles from './Signpost.module.css';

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
  /** Any of QF's words, on the juz road only, so the Quran font is fetched only where it shows. */
  quran: string | null;
  onMeasure: (measure: LabelMeasure) => void;
}

export function MeasureProbes({
  latin,
  arabic: arabicText,
  quran: quranText,
  onMeasure,
}: MeasureProbesProps) {
  const name = useRef<HTMLSpanElement>(null);
  const arabic = useRef<HTMLSpanElement>(null);
  const arabicLine = useRef<HTMLSpanElement>(null);
  const quran = useRef<HTMLSpanElement>(null);
  const quranLine = useRef<HTMLSpanElement>(null);
  const sub = useRef<HTMLSpanElement>(null);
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
        // Read through the ref at each call: the Quran probes mount only with the juz road.
        quran: (text) => measurer(quran.current, ctx)(text),
        quranLine: (text) => measurer(quranLine.current, ctx)(text),
        sub: measurer(sub.current, ctx),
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
      <span ref={sub} className={stopStyles.sub}>
        {latin}
      </span>
      {quranText ? (
        <>
          <span ref={quran} lang="ar" dir="rtl" className={`${stopStyles.arabic} ${stopStyles.quran}`}>
            {quranText}
          </span>
          <span ref={quranLine} lang="ar" dir="rtl" className={`${stopStyles.arLine} ${stopStyles.quran}`}>
            {quranText}
          </span>
        </>
      ) : null}
      <span ref={sign} className={signStyles.name}>
        {latin}
      </span>
      <span ref={signArabic} lang="ar" dir="rtl" className={`${signStyles.name} ${signStyles.arabic}`}>
        {arabicText}
      </span>
    </span>
  );
}
