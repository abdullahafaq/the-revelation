import { Fragment, type ReactNode } from 'react';
import { AyahMark } from '@/components/reader/AyahMark';
import type { StoryAyah } from '@/lib/story/types';
import styles from './AyahText.module.css';

interface AyahTextProps {
  ayah: StoryAyah;
  /** The screen's size and colour for the Arabic, and for its translation. */
  arabicClassName: string | undefined;
  translationClassName: string | undefined;
  /** The key ayah's Arabic, sized by its length (`ayahFontSize`). */
  arabicSize?: number;
  /** On a painting the ayah-end marks are drawn light; on the ivory ending, as in the reader. */
  tone?: 'art' | 'ivory';
  /** The translation as shown, when it is not the ayah's own (an excerpt with its ellipses). */
  translationText?: string | undefined;
  /** What sits between the Arabic and its translation: the key ayah's star rule. */
  children?: ReactNode;
}

/**
 * A clause of one verse, word by word. A cut clause has no ayah-end mark (the verse goes on, or went
 * before); the whole verse keeps its mark, with the clause's own words picked out.
 */
function ClauseWords({ ayah }: { ayah: StoryAyah }) {
  const { clause } = ayah;
  return ayah.verses.flatMap((verse) =>
    verse.words
      .map((word) => (
        <Fragment key={`${verse.key}-${word.position}`}>
          <span
            data-picked={
              (clause && !clause.cut && word.position >= clause.fromWord && word.position <= clause.toWord) ||
              undefined
            }
            className={styles.word}
          >
            {word.text}
          </span>{' '}
        </Fragment>
      ))
      .concat(clause?.cut ? [] : [<AyahMark key={`${verse.key}-end`} number={verse.number} />]),
  );
}

/** A passage of the Quran from QF, in the Hafs script with its ayah-end marks, then its translation. */
export function AyahText({
  ayah,
  arabicClassName,
  translationClassName,
  arabicSize,
  translationText,
  tone = 'art',
  children,
}: AyahTextProps) {
  return (
    <>
      <p
        lang="ar"
        dir="rtl"
        translate="no"
        className={[styles.arabic, 'notranslate', arabicClassName].filter(Boolean).join(' ')}
        data-tone={tone}
        style={arabicSize === undefined ? undefined : { fontSize: arabicSize }}
      >
        {ayah.clause ? (
          <ClauseWords ayah={ayah} />
        ) : (
          ayah.verses.map((verse) => (
            <Fragment key={verse.key}>
              {verse.text} <AyahMark number={verse.number} />{' '}
            </Fragment>
          ))
        )}
      </p>
      {children}
      <p
        translate="no"
        className={[styles.translation, 'notranslate', translationClassName].filter(Boolean).join(' ')}
      >
        {translationText ?? ayah.translation}
      </p>
    </>
  );
}
