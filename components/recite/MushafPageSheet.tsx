'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import type { MushafPagePayload } from '@/lib/recite/mushaf-lines';
import { type WordKey, wordKey } from '@/lib/recite/state';
import { computePillGeometry, type PillGeometry } from '@/lib/recite/tracking';
import type { ConfirmedSlip, ReciteSurahMeta, WordPosition } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './MushafPageSheet.module.css';

const ARABIC_DIGITS = new Intl.NumberFormat('ar-EG', { useGrouping: false });

/** Small eight-pointed star medallion in our gold & navy palette (no external assets). */
function CornerStar({ className }: { className?: string | undefined }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 1.5 14.9 6.6 20.5 5.5 17.4 10.6 22.5 12 17.4 13.4 20.5 18.5 14.9 17.4 12 22.5 9.1 17.4 3.5 18.5 6.6 13.4 1.5 12 6.6 10.6 3.5 5.5 9.1 6.6Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
    </svg>
  );
}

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
 * One physical page of the 604-page Madani mushaf in warm ivory paper, navy ink,
 * double gold rule with four eight-pointed corner star medallions, dotted inner border,
 * ornate lozenge surah cartouche, scalloped page-number medallion, and a gliding gold pill
 * behind the active recited word.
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
  const linesRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<(PillGeometry & { visible: boolean }) | null>(null);

  const primarySurah = data?.surahs[0] ? surahByNumber.get(data.surahs[0]) : undefined;
  const juzLabel = data
    ? fill(copy.mushafJuzArabic ?? 'الجزء {n}', { n: ARABIC_DIGITS.format(data.juz) })
    : '';

  const activeWordKey = activeWord ? `${activeWord.surah}:${activeWord.ayah}:${activeWord.word}` : null;

  // Measure the active word within this page to glide the solid gold highlight pill behind it.
  useLayoutEffect(() => {
    const container = linesRef.current;
    if (!container || !activeWordKey || !data) {
      setPill((prev) => (prev?.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const el = container.querySelector<HTMLElement>(`[data-mushaf-word="${activeWordKey}"]`);
    if (!el) {
      setPill((prev) => (prev?.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const cRect = container.getBoundingClientRect();
    const wRect = el.getBoundingClientRect();
    if (cRect.width === 0 || wRect.width === 0) return;
    const geom = computePillGeometry(wRect, cRect, 4, 1);
    setPill({ ...geom, visible: true });
  }, [activeWordKey, data]);

  return (
    <section
      className={styles.page}
      data-page-number={pageNumber}
      data-side={side}
      data-centered={data?.centered || undefined}
      aria-label={fill(copy.mushafPageAria ?? 'Page {n}', { n: pageNumber })}
    >
      <div className={styles.frame}>
        <CornerStar className={`${styles.cornerStar} ${styles.cornerTL}`} />
        <CornerStar className={`${styles.cornerStar} ${styles.cornerTR}`} />
        <CornerStar className={`${styles.cornerStar} ${styles.cornerBL}`} />
        <CornerStar className={`${styles.cornerStar} ${styles.cornerBR}`} />

        <div className={styles.innerBorder}>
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
              <div ref={linesRef} className={styles.lines} data-centered={data.centered || undefined}>
                {pill ? (
                  <div
                    className={styles.glidePill}
                    aria-hidden="true"
                    data-visible={pill.visible || undefined}
                    style={{
                      transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
                      width: `${pill.width}px`,
                      height: `${pill.height}px`,
                    }}
                  />
                ) : null}

                {data.lines.map((line) => {
                  if (line.kind === 'header') {
                    const s = surahByNumber.get(line.surah);
                    return (
                      <div key={`h-${line.lineNumber}`} className={styles.surahHeader}>
                        <CornerStar className={styles.headerStar} />
                        <span className={styles.headerLozenge}>
                          <span className={styles.surahHeaderText}>{s?.nameArabic ?? ''}</span>
                        </span>
                        <CornerStar className={styles.headerStar} />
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
                  const isActiveLine =
                    activeWord !== null &&
                    line.words.some(
                      (w) =>
                        w.charType !== 'end' &&
                        w.surah === activeWord.surah &&
                        w.ayah === activeWord.ayah &&
                        w.position === activeWord.word,
                    );

                  return (
                    <p
                      key={`w-${line.lineNumber}`}
                      className={styles.wordLine}
                      data-active-line={isActiveLine || undefined}
                    >
                      {line.words.map((w) => {
                        if (w.charType === 'end') {
                          return (
                            <button
                              key={`${w.key}-${w.position}-end`}
                              type="button"
                              className={styles.endMarker}
                              aria-label={`${w.text} — ${fill(copy.mushafAyahActionsAria ?? '', { key: w.key })}`}
                              onClick={() => onSelectAyah(w.key, w.surah, w.ayah)}
                            >
                              {w.text}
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
                        const isRecitedOnLine = isActiveLine && isCleared && !isWordActive;

                        return (
                          <span
                            key={`${w.key}-${w.position}`}
                            data-mushaf-word={`${w.surah}:${w.ayah}:${w.position}`}
                            className={styles.word}
                            aria-hidden={isHidden || undefined}
                            data-ayah-active={isAyahActive || undefined}
                            data-active={isWordActive || undefined}
                            data-recited={isRecitedOnLine || undefined}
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
              <svg className={styles.medallionRing} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
                <path
                  d="M20 2.5 23.4 6.2 28.5 5.4 29.8 10.3 34.6 12.2 33.4 17.2 37.2 20 33.4 22.8 34.6 27.8 29.8 29.7 28.5 34.6 23.4 33.8 20 37.5 16.6 33.8 11.5 34.6 10.2 29.7 5.4 27.8 6.6 22.8 2.8 20 6.6 17.2 5.4 12.2 10.2 10.3 11.5 5.4 16.6 6.2Z"
                  fill="rgb(217 164 65 / 0.1)"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </svg>
              <span className={styles.medallionNum}>{ARABIC_DIGITS.format(pageNumber)}</span>
            </span>
          </footer>
        </div>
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
