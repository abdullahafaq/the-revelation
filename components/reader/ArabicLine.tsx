'use client';

import { Fragment, type MouseEvent, memo, type PointerEvent, useLayoutEffect, useRef } from 'react';
import type { Verse } from '@/lib/qf/types';
import { tipShift } from '@/lib/reader/tip-shift';
import styles from './ArabicLine.module.css';
import { AyahMark } from './AyahMark';

export interface ArabicWordState {
  hidden?: boolean;
  revealed?: boolean;
  recited?: boolean;
  slip?: boolean;
  hint?: boolean;
}

interface ArabicLineProps {
  verse: Verse;
  /** The word position the recitation is on in this verse, if any. */
  activeWord: number | null;
  wordByWord: boolean;
  /** Clicking a word plays it; positions are QF's 1-based word positions. */
  onWord(verse: Verse, position: number): void;
  /** Optional per-word state for Recite/Practise hiding, slips, and recited ink. */
  wordState?: ((position: number) => ArabicWordState | undefined) | undefined;
  /** When true, suppresses per-word active glow so an external gliding pill draws the highlight. */
  suppressActiveGlow?: boolean | undefined;
}

function positionWordTip(word: HTMLElement): void {
  const tip = word.querySelector<HTMLElement>('[data-word-tip]');
  if (!tip || tip.offsetWidth === 0) return;
  const rect = word.getBoundingClientRect();
  const shift = tipShift(rect.left + rect.width / 2, tip.offsetWidth, window.innerWidth);
  tip.style.setProperty('--tip-shift', `${Math.round(shift)}px`);
}

/**
 * One ayah in the Uthmani Hafs font, word by word. Words aren't tab stops (a long surah would have
 * thousands); the verse's own play button is the keyboard path. The hover meaning and the
 * word-by-word line are hidden from assistive tech so the Arabic reads as one line of text.
 */
export const ArabicLine = memo(function ArabicLine({
  verse,
  activeWord,
  wordByWord,
  onWord,
  wordState,
  suppressActiveGlow,
}: ArabicLineProps) {
  const lineRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (activeWord === null || suppressActiveGlow) return;
    const word = lineRef.current?.querySelector<HTMLElement>(`[data-word="${activeWord}"]`);
    if (word) positionWordTip(word);
  }, [activeWord, suppressActiveGlow]);

  const click = (event: MouseEvent<HTMLElement>) => {
    const word = (event.target as HTMLElement).closest<HTMLElement>('[data-word]');
    if (word) onWord(verse, Number(word.dataset.word));
  };
  const pointerOver = (event: PointerEvent<HTMLElement>) => {
    const word = (event.target as HTMLElement).closest<HTMLElement>('[data-word]');
    if (word) positionWordTip(word);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a pointer shortcut; the verse's play button is the accessible control.
    // biome-ignore lint/a11y/useKeyWithClickEvents: as above, words deliberately aren't focusable.
    <span
      ref={lineRef}
      className={`${styles.line} notranslate`}
      translate="no"
      onClick={click}
      onPointerOver={pointerOver}
      data-wbw={wordByWord || undefined}
    >
      {verse.words.map((word) => {
        const st = wordState?.(word.position);
        const isActive = !suppressActiveGlow && word.position === activeWord;
        return (
          <Fragment key={word.position}>
            <span
              data-word={word.position}
              className={styles.word}
              aria-hidden={st?.hidden || undefined}
              data-active={isActive || undefined}
              data-hidden={st?.hidden || undefined}
              data-revealed={st?.revealed || undefined}
              data-recited={st?.recited || undefined}
              data-slip={st?.slip || undefined}
              data-hint={st?.hint || undefined}
            >
              {word.text}
              {word.translation && !st?.hidden ? (
                <span className={styles.tip} data-word-tip="" aria-hidden="true">
                  {word.translation}
                </span>
              ) : null}
              {wordByWord ? (
                <span className={styles.meaning} data-hidden={st?.hidden || undefined} aria-hidden="true">
                  {word.translation ?? '\u00A0'}
                </span>
              ) : null}
            </span>{' '}
          </Fragment>
        );
      })}
      <AyahMark number={verse.number} />
    </span>
  );
});
