'use client';

import { memo } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Verse } from '@/lib/qf/types';
import type { SheetTab } from '@/lib/reader/sheet-data';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import { ArabicLine } from './ArabicLine';
import { VerseMenu, type VerseMenuItem } from './VerseMenu';
import styles from './VerseRow.module.css';

export interface VerseActions {
  play(key: string): void;
  bookmark(key: string): void;
  /** Opens Save to a folder on this verse (signed in with Quran ID only). */
  file(key: string): void;
  copy(verse: Verse, withTranslation: boolean): void;
  share(verse: Verse): void;
  /** Opens the side sheet on this verse at one tab. */
  sheet(key: string, tab: SheetTab): void;
  story(index: number): void;
  word(verse: Verse, position: number): void;
}

interface VerseRowProps {
  verse: Verse;
  surahName: string;
  t: ReaderCopy['surah'];
  reportHref: string;
  quranComVerseUrl: string;
  bookmarked: boolean;
  /** Whether Save to a folder is offered: folders are quran.com collections, so Quran ID only. */
  canFile: boolean;
  /** 'playing' while the recitation is on this verse, 'paused' when it stopped here. */
  audio: 'playing' | 'paused' | null;
  activeWord: number | null;
  wordByWord: boolean;
  /** The index of a "behind" paragraph that starts at this ayah, if any. */
  storyIndex: number | null;
  actions: VerseActions;
}

export const VerseRow = memo(function VerseRow({
  verse,
  surahName,
  t,
  reportHref,
  quranComVerseUrl,
  bookmarked,
  canFile,
  audio,
  activeWord,
  wordByWord,
  storyIndex,
  actions,
}: VerseRowProps) {
  const key = verse.key;
  const playing = audio === 'playing';
  // On phones copy, share and note move into the ⋯ menu (board: wideTools).
  const narrowItems: VerseMenuItem[] = [
    { label: t.menuCopy, icon: 'copy', onSelect: () => actions.copy(verse, false), narrowOnly: true },
    { label: t.menuShare, icon: 'share', onSelect: () => actions.share(verse), narrowOnly: true },
    {
      label: t.menuWriteReflection,
      icon: 'pen',
      onSelect: () => actions.sheet(key, 'reflections'),
      narrowOnly: true,
    },
  ];
  const items: VerseMenuItem[] = [
    ...narrowItems,
    ...(canFile
      ? [{ label: t.menuSaveToFolder, icon: 'folder' as const, onSelect: () => actions.file(key) }]
      : []),
    { label: t.menuCopyWithTranslation, icon: 'copy', onSelect: () => actions.copy(verse, true) },
    { label: t.menuGoToTafsir, icon: 'tafsir', onSelect: () => actions.sheet(key, 'tafsir') },
    {
      label: t.menuOpenOnQuranCom,
      icon: 'external',
      href: fill(quranComVerseUrl, { surah: key.slice(0, key.indexOf(':')), ayah: verse.number }),
    },
    { label: t.menuReportError, icon: 'flag', href: reportHref },
  ];

  return (
    <article
      id={`ayah-${verse.number}`}
      data-ayah={verse.number}
      className={styles.row}
      data-audio={audio ?? undefined}
      aria-label={fill(t.ayahAria, { surah: surahName, n: verse.number })}
    >
      <div className={styles.tools}>
        <div className={styles.group}>
          <span className={styles.key}>{key}</span>
          <button
            type="button"
            className={styles.tool}
            onClick={() => actions.play(key)}
            aria-label={fill(playing ? t.pauseAyahAria : t.playAyahAria, { key })}
          >
            <Icon name={playing ? 'pause' : 'play'} size={13} />
          </button>
          <button
            type="button"
            className={styles.tool}
            data-on={bookmarked || undefined}
            onClick={() => actions.bookmark(key)}
            aria-label={fill(bookmarked ? t.removeBookmarkAyahAria : t.bookmarkAyahAria, { key })}
            aria-pressed={bookmarked}
          >
            <Icon name="bookmark" size={16} filled={bookmarked} />
          </button>
        </div>
        <div className={styles.group}>
          <button
            type="button"
            className={`${styles.tool} ${styles.wide}`}
            onClick={() => actions.copy(verse, false)}
            aria-label={fill(t.copyAyahAria, { key })}
          >
            <Icon name="copy" size={16} />
          </button>
          <button
            type="button"
            className={`${styles.tool} ${styles.wide}`}
            onClick={() => actions.share(verse)}
            aria-label={fill(t.shareAyahAria, { key })}
          >
            <Icon name="share" size={16} />
          </button>
          <button
            type="button"
            className={`${styles.tool} ${styles.wide}`}
            onClick={() => actions.sheet(key, 'reflections')}
            aria-label={fill(t.reflectAyahAria, { key })}
          >
            <Icon name="pen" size={16} />
          </button>
          <VerseMenu label={fill(t.moreAyahAria, { key })} items={items} triggerClassName={styles.tool} />
        </div>
      </div>
      <p lang="ar" dir="rtl" className={styles.arabic}>
        <ArabicLine verse={verse} activeWord={activeWord} wordByWord={wordByWord} onWord={actions.word} />
      </p>
      <p className={styles.translation}>{verse.translation}</p>
      <div className={styles.chips}>
        <button
          type="button"
          className={styles.chip}
          onClick={() => actions.sheet(key, 'tafsir')}
          aria-label={fill(t.chipTafsirsAria, { key })}
        >
          <Icon name="tafsir" size={14} />
          {t.chipTafsirs}
        </button>
        <span aria-hidden="true" className={styles.dot}>
          ·
        </span>
        <button
          type="button"
          className={styles.chip}
          onClick={() => actions.sheet(key, 'lessons')}
          aria-label={fill(t.chipLessonsAria, { key })}
        >
          <Icon name="lessons" size={14} />
          {t.chipLessons}
        </button>
        <span aria-hidden="true" className={styles.dot}>
          ·
        </span>
        <button
          type="button"
          className={styles.chip}
          onClick={() => actions.sheet(key, 'reflections')}
          aria-label={fill(t.chipReflectionsAria, { key })}
        >
          <Icon name="reflections" size={14} />
          {t.chipReflections}
        </button>
        <span aria-hidden="true" className={styles.dot}>
          ·
        </span>
        <button
          type="button"
          className={styles.chip}
          onClick={() => actions.sheet(key, 'words')}
          aria-label={fill(t.chipWordsAria, { key })}
        >
          <Icon name="words" size={14} />
          {t.chipWords}
        </button>
        {storyIndex !== null ? (
          <button type="button" className={styles.story} onClick={() => actions.story(storyIndex)}>
            <Icon name="story" size={14} />
            {t.chipStory}
          </button>
        ) : null}
      </div>
    </article>
  );
});
