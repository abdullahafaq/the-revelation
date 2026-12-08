'use client';

import { Fragment, type MouseEvent, memo } from 'react';
import type { Verse } from '@/lib/qf/types';
import styles from './ArabicLine.module.css';
import { AyahMark } from './AyahMark';

interface ArabicLineProps {
  verse: Verse;
  /** The word position the recitation is on in this verse, if any. */
  activeWord: number | null;
  wordByWord: boolean;
  /** Clicking a word plays it; positions are QF's 1-based word positions. */
  onWord(verse: Verse, position: number): void;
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
}: ArabicLineProps) {
  const click = (event: MouseEvent<HTMLElement>) => {
    const word = (event.target as HTMLElement).closest<HTMLElement>('[data-word]');
    if (word) onWord(verse, Number(word.dataset.word));
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a pointer shortcut; the verse's play button is the accessible control.
    // biome-ignore lint/a11y/useKeyWithClickEvents: as above, words deliberately aren't focusable.
    <span className={styles.line} onClick={click} data-wbw={wordByWord || undefined}>
      {verse.words.map((word) => (
        <Fragment key={word.position}>
          <span
            data-word={word.position}
            className={styles.word}
            data-active={word.position === activeWord || undefined}
          >
            {word.text}
            {word.translation ? (
              <span className={styles.tip} aria-hidden="true">
                {word.translation}
              </span>
            ) : null}
            {wordByWord ? (
              <span className={styles.meaning} aria-hidden="true">
                {word.translation ?? ' '}
              </span>
            ) : null}
          </span>{' '}
        </Fragment>
      ))}
      <AyahMark number={verse.number} />
    </span>
  );
});
