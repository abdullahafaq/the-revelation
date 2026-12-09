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
  /** What sits between the Arabic and its translation: the key ayah's star rule. */
  children?: ReactNode;
}

/** A passage of the Quran from QF, in the Hafs script with its ayah-end marks, then its translation. */
export function AyahText({
  ayah,
  arabicClassName,
  translationClassName,
  arabicSize,
  tone = 'art',
  children,
}: AyahTextProps) {
  return (
    <>
      <p
        lang="ar"
        dir="rtl"
        className={[styles.arabic, arabicClassName].filter(Boolean).join(' ')}
        data-tone={tone}
        style={arabicSize === undefined ? undefined : { fontSize: arabicSize }}
      >
        {ayah.verses.map((verse) => (
          <Fragment key={verse.key}>
            {verse.text} <AyahMark number={verse.number} />{' '}
          </Fragment>
        ))}
      </p>
      {children}
      <p className={[styles.translation, translationClassName].filter(Boolean).join(' ')}>
        {ayah.translation}
      </p>
    </>
  );
}
