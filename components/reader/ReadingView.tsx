'use client';

import { Fragment } from 'react';
import type { Verse } from '@/lib/qf/types';
import { groupByMushafPage } from '@/lib/quran/paging';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import { ArabicLine } from './ArabicLine';
import { ReaderSegmented } from './ReaderSegmented';
import styles from './ReadingView.module.css';

type Tab = 'arabic' | 'translation';

interface ReadingViewProps {
  t: ReaderCopy['surah'];
  verses: Verse[];
  tab: Tab;
  onTab(tab: Tab): void;
  /** The ayah being recited (warm wash) or picked with ←/→ (lighter wash). */
  playing: { ayah: number; word: number | null; on: boolean } | null;
  selected: number | null;
  onWord(verse: Verse, position: number): void;
  /** Shown while more ayahs are loading: the page isn't complete yet. */
  partial: boolean;
}

/** Board §4: Reading mode, a continuous mushaf-style page (Arabic) or the translation alone. */
export function ReadingView({ t, verses, tab, onTab, playing, selected, onWord, partial }: ReadingViewProps) {
  const pages = groupByMushafPage(verses);
  const lastPage = pages.at(-1)?.page;
  const wash = (ayah: number) =>
    playing?.ayah === ayah ? (playing.on ? 'playing' : 'paused') : selected === ayah ? 'paused' : undefined;

  return (
    <div className={styles.reading}>
      <ReaderSegmented
        label={t.readTabsAria}
        value={tab}
        onChange={onTab}
        options={[
          { value: 'arabic', label: t.readTabArabic },
          { value: 'translation', label: t.readTabTranslation },
        ]}
      />
      {tab === 'arabic' ? (
        <div className={styles.pages}>
          {pages.map((page, i) => (
            <Fragment key={page.page}>
              {i > 0 ? <PageRule label={pages[i - 1]?.page ?? page.page} t={t} /> : null}
              <p lang="ar" dir="rtl" translate="no" className={`${styles.page} notranslate`}>
                {page.verses.map((verse) => (
                  <span
                    key={verse.key}
                    id={`ayah-${verse.number}`}
                    data-ayah={verse.number}
                    className={styles.ayah}
                    data-audio={wash(verse.number)}
                  >
                    <ArabicLine
                      verse={verse}
                      activeWord={playing?.ayah === verse.number ? playing.word : null}
                      wordByWord={false}
                      onWord={onWord}
                    />{' '}
                  </span>
                ))}
              </p>
            </Fragment>
          ))}
        </div>
      ) : (
        <ol className={styles.translations}>
          {verses.map((verse) => (
            <li
              key={verse.key}
              id={`ayah-${verse.number}`}
              data-ayah={verse.number}
              className={styles.item}
              data-audio={wash(verse.number)}
            >
              <span className={styles.number}>{verse.number}</span>
              <span translate="no" className="notranslate">
                {verse.translation}
              </span>
            </li>
          ))}
        </ol>
      )}
      {lastPage !== undefined && !partial ? <PageRule label={lastPage} t={t} /> : null}
    </div>
  );
}

function PageRule({ label, t }: { label: number; t: ReaderCopy['surah'] }) {
  return (
    <div className={styles.rule}>
      <span className="visually-hidden">{fill(t.pageEndAria, { n: label })}</span>
      <span aria-hidden="true" className={styles.line} />
      <span aria-hidden="true">{fill(t.pageRule, { n: label })}</span>
      <span aria-hidden="true" className={styles.line} />
    </div>
  );
}
