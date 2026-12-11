'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { computeLineScaleX, isSurahLastLine, MIN_LINE_SCALE, pageTextFit } from '@/lib/recite/mushaf-book';
import type { MushafPagePayload } from '@/lib/recite/mushaf-lines';
import { isRecitedWord, type RecitedRun, type WordKey, wordKey } from '@/lib/recite/state';
import { computePillGeometry, type PillGeometry } from '@/lib/recite/tracking';
import type { ConfirmedSlip, ReciteSurahMeta, WordPosition } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './MushafPageSheet.module.css';

const ARABIC_DIGITS = new Intl.NumberFormat('ar-EG', { useGrouping: false });
const SKELETON_LINE_COUNT = 15;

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
  /** Stretches heard from where each take began, so words said before recognition locked show too. */
  recitedRuns: readonly RecitedRun[];
  slipsByWord: ReadonlyMap<WordKey, ConfirmedSlip>;
  marginSlipKeys?: ReadonlySet<string> | undefined;
  copy: Record<string, string>;
  onSelectAyah(key: string, surah: number, ayah: number): void;
  onRetry(page: number): void;
  onEdgeTurn?: (() => void) | undefined;
  edgeTurnLabel?: string | undefined;
}

/**
 * One physical page of the 604-page Madani mushaf in warm ivory paper, deep navy ink and
 * linework, and gold accents. Ornaments reference the single shared `<svg><defs>` in MushafClient.
 */
/** A surah's last line this full (of the line width) is justified rather than centred. */
const FULL_LINE_RATIO = 0.86;

export function MushafPageSheet({
  pageNumber,
  side,
  data,
  error,
  surahByNumber,
  bismillahText,
  hideWords,
  activeWord,
  clearedWords,
  recitedRuns,
  slipsByWord,
  marginSlipKeys,
  copy,
  onSelectAyah,
  onRetry,
  onEdgeTurn,
  edgeTurnLabel,
}: MushafPageSheetProps) {
  const linesRef = useRef<HTMLDivElement>(null);
  const [fitTick, setFitTick] = useState(0);
  const [pill, setPill] = useState<(PillGeometry & { visible: boolean }) | null>(null);

  const primarySurah = data?.surahs[0] ? surahByNumber.get(data.surahs[0]) : undefined;
  const surahHeadLabel = primarySurah
    ? fill(copy.mushafSurahArabic ?? 'سورة {name}', { name: primarySurah.nameArabic })
    : '';
  const juzLabel = data
    ? fill(copy.mushafJuzArabic ?? 'الجزء {n}', { n: ARABIC_DIGITS.format(data.juz) })
    : '';

  const activeWordKey = activeWord ? `${activeWord.surah}:${activeWord.ayah}:${activeWord.word}` : null;

  // Measure every word line and scale overflowing ones down horizontally with `transform: scaleX(ratio)`
  // (clamped >= 0.86, origin on the right for RTL) so lines never wrap. Re-fit whenever the page is
  // shown (page-flip mounts neighbouring pages hidden, where nothing can be measured), whenever a font
  // finishes loading (the Quran font can land after `fonts.ready`), and on resize.
  useEffect(() => {
    const container = linesRef.current;
    if (!container || !data) return;

    const fitLines = () => {
      const lineEls = [...container.querySelectorAll<HTMLElement>('[data-word-line]')];
      // The words' own widths plus the gaps: scrollWidth misses the half of a centred line that spills
      // to the other side, and offsetWidth ignores transforms, so this holds for every alignment.
      // Layout widths only: screen rects are skewed while page-flip tilts a page mid-turn, which once
      // shrank whole pages. offsetWidth rounds each word, so allow half a pixel a word for that.
      const wordsWidth = (lineEl: HTMLElement) => {
        let width = 0;
        for (const child of lineEl.children) width += (child as HTMLElement).offsetWidth + 0.5;
        return width;
      };
      const naturalWidth = (lineEl: HTMLElement) => {
        const gap = Number.parseFloat(getComputedStyle(lineEl).columnGap) || 0;
        return wordsWidth(lineEl) + gap * Math.max(0, lineEl.children.length - 1) + 1;
      };
      // A page set from its height alone can hold a line too long to squeeze (a narrow page, a long
      // line): shrink the whole page's text just enough that its longest line fits at the squeeze limit.
      container.style.setProperty('--mushaf-text-fit', '1');
      const fit = pageTextFit(
        lineEls.map((lineEl) => [naturalWidth(lineEl), lineEl.clientWidth]),
        MIN_LINE_SCALE,
      );
      if (fit < 1) container.style.setProperty('--mushaf-text-fit', String(fit));
      for (const lineEl of lineEls) {
        const available = lineEl.clientWidth;
        if (available <= 0 || lineEl.children.length === 0) continue;
        // A surah's last line is centred only when it is short; one that nearly fills the line is
        // justified edge to edge, as print does. Judged on the words alone, so the gap can't flip it.
        const full = lineEl.hasAttribute('data-short') && wordsWidth(lineEl) > available * FULL_LINE_RATIO;
        lineEl.toggleAttribute('data-full', full);
        const natural = naturalWidth(lineEl);
        const scale = computeLineScaleX(natural, available, MIN_LINE_SCALE);
        lineEl.style.transform = scale < 1 ? `scaleX(${scale})` : '';
      }
      // A re-fit can change a line's squeeze: let the highlight measure again.
      setFitTick((n) => n + 1);
    };

    fitLines();

    let cancelled = false;
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    const onFonts = () => {
      if (!cancelled) fitLines();
    };
    void fonts?.ready.then(onFonts);
    fonts?.addEventListener('loadingdone', onFonts);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fitLines()) : null;
    ro?.observe(container);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) fitLines();
          })
        : null;
    io?.observe(container);

    return () => {
      cancelled = true;
      fonts?.removeEventListener('loadingdone', onFonts);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [data]);

  // Measure the active word within this page to glide the solid gold highlight pill behind it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `fitTick` re-measures after a re-fit.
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
    // Layout offsets, not screen rects: a page mid-flip (tilted by page-flip), the zoom camera and
    // page-flip's fitting all change what the screen shows but never these. Only the line's own
    // squeeze (scaleX, anchored per its transform-origin) moves the word, so apply just that.
    const lineEl = el.offsetParent instanceof HTMLElement ? el.offsetParent : null;
    if (!lineEl || container.offsetWidth === 0) return;
    const lineLeft = lineEl.offsetLeft;
    const lineWidth = lineEl.offsetWidth;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(lineEl).transform);
    const squeeze = matrix.a || 1;
    const origin = Number.parseFloat(getComputedStyle(lineEl).transformOrigin) || lineWidth;
    const local = {
      left: lineLeft + origin + (el.offsetLeft - origin) * squeeze,
      top: lineEl.offsetTop + el.offsetTop,
      width: el.offsetWidth * squeeze,
      height: el.offsetHeight,
    };
    const geom = computePillGeometry(
      local,
      { left: 0, top: 0, width: container.offsetWidth, height: container.offsetHeight },
      4,
      1,
    );
    setPill({ ...geom, visible: true });
  }, [activeWordKey, data, fitTick]);

  const versesCountFor = (surah: number) => surahByNumber.get(surah)?.versesCount;

  return (
    <section
      className={styles.page}
      data-page-number={pageNumber}
      data-side={side}
      data-centered={data?.centered || undefined}
      aria-label={fill(copy.mushafPageAria ?? 'Page {n}', { n: pageNumber })}
    >
      {/* Page head above the frame, outside the ornamental border. */}
      <header className={styles.pageHead} dir="rtl">
        <span lang="ar" className={styles.surahTitle}>
          {surahHeadLabel}
        </span>
        <span lang="ar" className={styles.juzLabel}>
          {juzLabel}
        </span>
      </header>

      {/* Two-rule ornamental frame: 1.5px navy outer, patterned star+dot band, 1px navy inner, 4 corner medallions. */}
      <div className={styles.frame}>
        <svg className={styles.frameBand} aria-hidden="true" focusable="false">
          <rect width="100%" height="100%" fill="url(#mushaf-band-pattern)" />
        </svg>

        <svg
          className={`${styles.cornerMedallion} ${styles.cornerTL}`}
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <use href="#mushaf-corner-medallion" />
        </svg>
        <svg
          className={`${styles.cornerMedallion} ${styles.cornerTR}`}
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <use href="#mushaf-corner-medallion" />
        </svg>
        <svg
          className={`${styles.cornerMedallion} ${styles.cornerBL}`}
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <use href="#mushaf-corner-medallion" />
        </svg>
        <svg
          className={`${styles.cornerMedallion} ${styles.cornerBR}`}
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <use href="#mushaf-corner-medallion" />
        </svg>

        <div className={styles.innerBorder}>
          <div className={`${styles.body} notranslate`} lang="ar" dir="rtl" translate="no">
            {!data && !error ? (
              <div className={styles.skeleton} role="status" aria-label={copy.versesLoading}>
                {Array.from({ length: SKELETON_LINE_COUNT }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: static 15-line skeleton bars.
                  <Skeleton key={i} width={i % 4 === 3 ? '86%' : '96%'} height={14} shape="text" />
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
              <>
                {data.centered ? (
                  <svg
                    className={styles.mihrabArch}
                    viewBox="0 0 300 420"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <use href="#mushaf-mihrab-arch" />
                  </svg>
                ) : null}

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
                      const label = s
                        ? fill(copy.mushafSurahArabic ?? 'سورة {name}', { name: s.nameArabic })
                        : '';
                      return (
                        <div key={`h-${line.lineNumber}`} className={styles.surahHeader}>
                          <svg className={styles.headerLattice} aria-hidden="true" focusable="false">
                            <rect width="100%" height="100%" fill="url(#mushaf-cartouche-lattice)" />
                          </svg>
                          <svg
                            className={styles.headerMedallion}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            focusable="false"
                          >
                            <use href="#mushaf-corner-medallion" />
                          </svg>
                          <span className={styles.headerLozenge}>
                            <span className={styles.surahHeaderText}>{label}</span>
                          </span>
                          <svg
                            className={styles.headerMedallion}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            focusable="false"
                          >
                            <use href="#mushaf-corner-medallion" />
                          </svg>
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
                    const isShortLine = !data.centered && isSurahLastLine(line.words, versesCountFor);
                    const slipWord = marginSlipKeys
                      ? line.words.find((w) => marginSlipKeys.has(w.key))
                      : undefined;

                    return (
                      <p
                        key={`w-${line.lineNumber}`}
                        className={styles.wordLine}
                        data-word-line="true"
                        data-short={isShortLine || undefined}
                        data-active-line={isActiveLine || undefined}
                      >
                        {slipWord ? (
                          <button
                            type="button"
                            className={styles.marginSlipDot}
                            aria-label={fill(copy.mushafSlipDotAria ?? '', { key: slipWord.key })}
                            onClick={() => onSelectAyah(slipWord.key, slipWord.surah, slipWord.ayah)}
                          />
                        ) : null}
                        {line.words.map((w) => {
                          if (w.charType === 'end') {
                            const isAyahActive =
                              activeWord !== null &&
                              activeWord.surah === w.surah &&
                              activeWord.ayah === w.ayah;
                            return (
                              <button
                                key={`${w.key}-${w.position}-end`}
                                type="button"
                                className={styles.endMarker}
                                data-ayah-active={isAyahActive || undefined}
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
                          const isCleared = isRecitedWord(
                            { clearedWords, recitedRuns },
                            { surah: w.surah, ayah: w.ayah, word: w.position },
                          );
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

                {data.centered ? (
                  <svg
                    className={styles.openingDots}
                    viewBox="0 0 140 14"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <use href="#mushaf-opening-dots" />
                  </svg>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Page foot below the frame: scalloped navy-ringed medallion with gold fill tint. */}
      <footer className={styles.pageFoot}>
        <span className={styles.medallion} lang="ar">
          <svg className={styles.medallionRing} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
            <use href="#mushaf-page-medallion" />
          </svg>
          <span className={styles.medallionNum}>{ARABIC_DIGITS.format(pageNumber)}</span>
        </span>
      </footer>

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
