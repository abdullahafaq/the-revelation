'use client';

import { Skeleton } from '@/components/ui/Skeleton';
import type { MushafPagePayload } from '@/lib/recite/mushaf-lines';
import { type WordKey, wordKey } from '@/lib/recite/state';
import type { ConfirmedSlip, ReciteSurahMeta, WordPosition } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './MushafPageSheet.module.css';

const ARABIC_DIGITS = new Intl.NumberFormat('ar-EG', { useGrouping: false });

interface MushafPageSheetProps {
  pageNumber: number;
  side: 'right' | 'left' | 'single';
  data: MushafPagePayload | null;
  loading: boolean;
  error: boolean;
  surahByNumber: ReadonlyMap<number, ReciteSurahMeta>;
  bismillahText: string;
  hideWords: boolean;
  activeWord: WordPosition | null;
  clearedWords: ReadonlySet<WordKey>;
  slipsByWord: ReadonlyMap<WordKey, ConfirmedSlip>;
  copy: Record<string, string>;
  onSelectAyah(key: string, surah: number, ayah: number): void;
  onRetry(page: number): void;
  onEdgeTurn?: (() => void) | undefined;
  edgeTurnLabel?: string | undefined;
}

/**
 * One physical page of the 604-page Madani mushaf in warm ivory paper, navy ink, and a fine
 * double gold rule. Renders real Arabic text (KFGQPC Hafs) with optional Hide-words blur and
 * confirmed slip underlines.
 */
export function MushafPageSheet({
  pageNumber,
  side,
  data,
  loading,
  error,
  surahByNumber,
  bismillahText,
  hideWords,
  activeWord,
  clearedWords,
  slipsByWord,
  copy,
  onSelectAyah,
  onRetry,
  onEdgeTurn,
  edgeTurnLabel,
}: MushafPageSheetProps) {
  const primarySurah = data?.surahs[0] ? surahByNumber.get(data.surahs[0]) : undefined;
  const juzLabel = data
    ? fill(copy.mushafJuzArabic ?? 'الجزء {n}', { n: ARABIC_DIGITS.format(data.juz) })
    : '';

  return (
    <section
      className={styles.page}
      data-side={side}
      data-centered={data?.centered || undefined}
      aria-label={fill(copy.mushafPageAria ?? 'Page {n}', { n: pageNumber })}
    >
      <div className={styles.frame}>
        <header className={styles.pageHead} dir="rtl">
          <span lang="ar" className={styles.surahTitle}>
            {primarySurah?.nameArabic ?? ''}
          </span>
          <span lang="ar" className={styles.juzLabel}>
            {juzLabel}
          </span>
        </header>

        <div className={styles.body} lang="ar" dir="rtl">
          {loading && !data ? (
            <div className={styles.skeleton} role="status" aria-label={copy.versesLoading}>
              {Array.from({ length: 12 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton rows.
                <Skeleton key={i} width={i % 3 === 0 ? '96%' : '88%'} height={18} shape="text" />
              ))}
            </div>
          ) : error && !data ? (
            <div className={styles.errorBox} dir="ltr" lang="en">
              <p className={styles.errorText}>{fill(copy.mushafLoadError ?? '', { n: pageNumber })}</p>
              <button type="button" className={styles.retryBtn} onClick={() => onRetry(pageNumber)}>
                {copy.errorRetry}
              </button>
            </div>
          ) : data ? (
            <div className={styles.lines} data-centered={data.centered || undefined}>
              {data.lines.map((line) => {
                if (line.kind === 'header') {
                  const s = surahByNumber.get(line.surah);
                  return (
                    <div key={`h-${line.lineNumber}`} className={styles.surahHeader}>
                      <span className={styles.surahHeaderText}>{s?.nameArabic ?? ''}</span>
                    </div>
                  );
                }
                if (line.kind === 'bismillah') {
                  return (
                    <div key={`b-${line.lineNumber}`} className={styles.bismillah}>
                      {bismillahText}
                    </div>
                  );
                }
                return (
                  <p key={`w-${line.lineNumber}`} className={styles.wordLine}>
                    {line.words.map((w) => {
                      if (w.charType === 'end') {
                        return (
                          <button
                            key={`${w.key}-${w.position}-end`}
                            type="button"
                            className={styles.endMarker}
                            aria-label={fill(copy.mushafAyahActionsAria ?? '', { key: w.key })}
                            onClick={() => onSelectAyah(w.key, w.surah, w.ayah)}
                          >
                            <span aria-hidden="true">{w.text}</span>
                          </button>
                        );
                      }
                      const k = wordKey({ surah: w.surah, ayah: w.ayah, word: w.position });
                      const isAyahActive =
                        activeWord !== null && activeWord.surah === w.surah && activeWord.ayah === w.ayah;
                      const isWordActive = isAyahActive && activeWord?.word === w.position;
                      const hasSlip = slipsByWord.has(k);
                      const isCleared = clearedWords.has(k);
                      const isHidden = hideWords && !isCleared && !hasSlip && !isWordActive;

                      return (
                        <span
                          key={`${w.key}-${w.position}`}
                          className={styles.word}
                          aria-hidden={isHidden || undefined}
                          data-ayah-active={isAyahActive || undefined}
                          data-active={isWordActive || undefined}
                          data-hidden={isHidden || undefined}
                          data-slip={hasSlip || undefined}
                        >
                          {w.text}
                        </span>
                      );
                    })}
                  </p>
                );
              })}
            </div>
          ) : null}
        </div>

        <footer className={styles.pageFoot}>
          <span className={styles.medallion} lang="ar">
            {ARABIC_DIGITS.format(pageNumber)}
          </span>
        </footer>
      </div>

      {onEdgeTurn && edgeTurnLabel ? (
        <button
          type="button"
          className={styles.edgeZone}
          data-side={side}
          aria-label={edgeTurnLabel}
          onClick={onEdgeTurn}
        />
      ) : null}
    </section>
  );
}
