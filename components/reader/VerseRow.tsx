'use client';

import { memo } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Verse } from '@/lib/qf/types';
import type { SheetTab } from '@/lib/reader/sheet-data';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import { ArabicLine, type ArabicWordState } from './ArabicLine';
import { TranslationText } from './TranslationText';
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
  /** Opens Compare translations in the side sheet / study panel. */
  compare?(key: string): void;
  /** Opens Share as image preview dialog for this verse. */
  shareImage?(verse: Verse): void;
  story(index: number): void;
  word(verse: Verse, position: number): void;
}

const NOOP_WORD = () => undefined;

interface VerseRowProps {
  verse: Verse;
  surahName: string;
  t?: ReaderCopy['surah'] | undefined;
  reportHref?: string | undefined;
  textIssueReportHref?: string | undefined;
  quranComVerseUrl?: string | undefined;
  bookmarked?: boolean | undefined;
  /** Whether Save to a folder is offered: folders are quran.com collections, so Quran ID only. */
  canFile?: boolean | undefined;
  /** 'playing' while the recitation is on this verse, 'paused' when it stopped here. */
  audio: 'playing' | 'paused' | null;
  activeWord: number | null;
  wordByWord: boolean;
  /** The index of a "behind" paragraph that starts at this ayah, if any. */
  storyIndex?: number | null | undefined;
  actions?: VerseActions | undefined;
  /** Hides verse action buttons, ⋯ menu, and bottom chips (used by Recite Follow/Practise). */
  hideTools?: boolean | undefined;
  /** Controls whether the translation is rendered below the Arabic line (default true). */
  showTranslation?: boolean | undefined;
  /** Screen-reader label when words in this verse are hidden during Practise. */
  hiddenVerseAria?: string | undefined;
  /** Per-word state callback for Recite hiding, slips, hints, and recited ink. */
  wordState?: ((position: number) => ArabicWordState | undefined) | undefined;
  /** Suppresses per-word active glow when an external gliding pill is used. */
  suppressActiveGlow?: boolean | undefined;
  /** Optional custom aria-label override when `t` is omitted. */
  ayahAriaLabel?: string | undefined;
}

export const VerseRow = memo(function VerseRow({
  verse,
  surahName,
  t,
  reportHref = '',
  textIssueReportHref = '',
  quranComVerseUrl = '',
  bookmarked = false,
  canFile = false,
  audio,
  activeWord,
  wordByWord,
  storyIndex = null,
  actions,
  hideTools = false,
  showTranslation = true,
  hiddenVerseAria,
  wordState,
  suppressActiveGlow,
  ayahAriaLabel,
}: VerseRowProps) {
  const key = verse.key;
  const playing = audio === 'playing';
  const showMenus = !hideTools && t && actions;
  // On phones copy, share and note move into the ⋯ menu (board: wideTools).
  const narrowItems: VerseMenuItem[] = showMenus
    ? [
        { label: t.menuCopy, icon: 'copy', onSelect: () => actions.copy(verse, false), narrowOnly: true },
        { label: t.menuShare, icon: 'share', onSelect: () => actions.share(verse), narrowOnly: true },
        {
          label: t.menuWriteReflection,
          icon: 'pen',
          onSelect: () => actions.sheet(key, 'reflections'),
          narrowOnly: true,
        },
      ]
    : [];
  const surahNumber = Number(key.split(':')[0]);
  const items: VerseMenuItem[] = showMenus
    ? [
        ...narrowItems,
        ...(canFile
          ? [{ label: t.menuSaveToFolder, icon: 'folder' as const, onSelect: () => actions.file(key) }]
          : []),
        { label: t.menuCopyWithTranslation, icon: 'copy', onSelect: () => actions.copy(verse, true) },
        { label: t.menuGoToTafsir, icon: 'tafsir', onSelect: () => actions.sheet(key, 'tafsir') },
        ...(actions.compare
          ? [
              {
                label: t.menuCompareTranslations,
                icon: 'words' as const,
                onSelect: () => actions.compare?.(key),
              },
            ]
          : []),
        ...(actions.shareImage
          ? [
              {
                label: t.menuShareAsImage,
                icon: 'share' as const,
                onSelect: () => actions.shareImage?.(verse),
              },
            ]
          : []),
        {
          label: t.menuPractiseFromHere,
          icon: 'mic',
          href: `/recite?mode=practise&surah=${surahNumber}&from=${verse.number}`,
        },
        ...(quranComVerseUrl
          ? [
              {
                label: t.menuOpenOnQuranCom,
                icon: 'external' as const,
                href: fill(quranComVerseUrl, { surah: surahNumber, ayah: verse.number }),
              },
            ]
          : []),
        ...(textIssueReportHref
          ? [{ label: t.menuReportTextIssue, icon: 'flag' as const, href: textIssueReportHref }]
          : []),
        { label: t.menuReportError, icon: 'flag', href: reportHref },
      ]
    : [];

  const ariaLabel =
    ayahAriaLabel ??
    (t ? fill(t.ayahAria, { surah: surahName, n: verse.number }) : `${surahName} ${verse.number}`);

  return (
    <article
      id={`ayah-${verse.number}`}
      data-ayah={verse.number}
      className={styles.row}
      data-audio={audio ?? undefined}
      aria-label={ariaLabel}
    >
      <div className={styles.tools}>
        <div className={styles.group}>
          <span className={styles.key}>{key}</span>
          {hiddenVerseAria ? <span className={styles.srOnly}>{hiddenVerseAria}</span> : null}
          {showMenus ? (
            <>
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
            </>
          ) : null}
        </div>
        {showMenus ? (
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
        ) : null}
      </div>
      <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
        <ArabicLine
          verse={verse}
          activeWord={activeWord}
          wordByWord={wordByWord}
          onWord={actions?.word ?? NOOP_WORD}
          wordState={wordState}
          suppressActiveGlow={suppressActiveGlow}
        />
      </p>
      {showTranslation ? (
        <p translate="no" className={`${styles.translation} notranslate`}>
          <TranslationText
            text={verse.translation}
            segments={verse.translationSegments}
            labels={
              t
                ? {
                    footnoteAria: t.footnoteButtonAria,
                    footnoteTitle: t.footnoteTitle,
                    footnoteLoading: t.footnoteLoading,
                    footnoteError: t.footnoteError,
                    footnoteRetry: t.footnoteRetry,
                    footnoteCloseAria: t.footnoteCloseAria,
                  }
                : undefined
            }
          />
        </p>
      ) : null}
      {showMenus ? (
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
      ) : null}
    </article>
  );
});
