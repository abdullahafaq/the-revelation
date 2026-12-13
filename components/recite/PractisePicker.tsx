'use client';

import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Icon } from '@/components/ui/Icon';
import { searchPickerSurahs } from '@/lib/recite/picker-search';
import { formatShortDate, isSameDay, type PracticeLog } from '@/lib/recite/practice-log';
import type { PracticePassage, ReciteSurahMeta, VisibilityMode } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './PractisePicker.module.css';

interface PractisePickerProps {
  open: boolean;
  surahs: ReciteSurahMeta[];
  /** The site search's spelling aliases ("yaseen" → 36), so both searches match alike. */
  surahAliases: Readonly<Record<string, number>>;
  practiceLog: PracticeLog;
  initialPassage: PracticePassage | null;
  visibility: VisibilityMode;
  copy: Record<string, string>;
  onVisibilityChange(mode: VisibilityMode): void;
  onStart(passage: PracticePassage, visibility: VisibilityMode): void;
  onClose(): void;
}

/**
 * Centred rounded-rectangle palette matching SearchPalette on desktop and bottom sheet on phones,
 * with keyboard navigation (ArrowUp/ArrowDown/Enter/Escape), Arabic surah names, practice log,
 * verse-range steppers, and visibility segmented control.
 */
export function PractisePicker({
  open,
  surahs,
  surahAliases,
  practiceLog,
  initialPassage,
  visibility,
  copy,
  onVisibilityChange,
  onStart,
  onClose,
}: PractisePickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();
  const listId = useId();
  const fromId = useId();
  const toId = useId();

  const [query, setQuery] = useState('');
  const [selectedSurah, setSelectedSurah] = useState<number>(initialPassage?.surah ?? 67);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);
  const [fromAyah, setFromAyah] = useState<number>(initialPassage?.fromAyah ?? 1);
  const [toAyah, setToAyah] = useState<number>(initialPassage?.toAyah ?? 30);

  const surahMap = useMemo(() => new Map(surahs.map((s) => [s.number, s])), [surahs]);
  const activeSurah = surahMap.get(selectedSurah) ?? surahs[0];

  useEffect(() => {
    if (!open) return;
    if (initialPassage) {
      setSelectedSurah(initialPassage.surah);
      setFromAyah(initialPassage.fromAyah);
      setToAyah(initialPassage.toAyah);
    } else {
      const def = surahMap.get(67) ?? surahs[0];
      if (def) {
        setSelectedSurah(def.number);
        setFromAyah(1);
        setToAyah(def.versesCount);
      }
    }
    setQuery('');
    setHighlightedIdx(0);
  }, [open, initialPassage, surahMap, surahs]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      searchRef.current?.focus({ preventScroll: true });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const filtered = useMemo(
    () => searchPickerSurahs(surahs, query, surahAliases),
    [surahs, query, surahAliases],
  );
  const searching = query.trim() !== '';

  // While searching, the best match leads (as in the site search); otherwise the chosen surah does.
  useEffect(() => {
    if (searching || filtered.length === 0) {
      setHighlightedIdx(0);
      return;
    }
    const selIdx = filtered.findIndex((s) => s.number === selectedSurah);
    setHighlightedIdx(Math.max(selIdx, 0));
  }, [filtered, searching, selectedSurah]);

  // On opening, bring the chosen surah into sight (Al-Mulk sits far down the list). A frame later,
  // so rows that grew a practice line are already laid out.
  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      const list = listRef.current;
      const row = list?.querySelector<HTMLElement>('[aria-selected="true"]');
      // Scrolls the list alone: scrollIntoView would also nudge the clipped panel around it.
      if (list && row) list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const selectSurah = (surah: ReciteSurahMeta) => {
    setSelectedSurah(surah.number);
    setFromAyah(1);
    setToAyah(surah.versesCount);
  };

  const scrollRowIntoView = (index: number) => {
    const row = listRef.current?.querySelector<HTMLElement>(`[data-idx="${index}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // A search field spends the first Escape on clearing its text, so the dialog never hears it.
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (highlightedIdx + 1) % filtered.length;
      setHighlightedIdx(next);
      scrollRowIntoView(next);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (highlightedIdx - 1 + filtered.length) % filtered.length;
      setHighlightedIdx(next);
      scrollRowIntoView(next);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[highlightedIdx];
      if (target) selectSurah(target);
    }
  };

  const todayIso = new Date().toISOString();

  const formatLogLine = (surahNum: number): string | null => {
    const rec = practiceLog[surahNum];
    if (!rec) return null;
    const last = rec.lastCleanAt
      ? isSameDay(rec.lastCleanAt, todayIso)
        ? (copy.pickerLastCleanToday ?? '')
        : fill(copy.pickerLastCleanDate ?? '', { date: formatShortDate(rec.lastCleanAt) })
      : isSameDay(rec.lastRunAt, todayIso)
        ? (copy.pickerLastRunToday ?? '')
        : fill(copy.pickerLastRunDate ?? '', { date: formatShortDate(rec.lastRunAt) });
    return rec.runs === 1
      ? fill(copy.pickerPractisedOne ?? '', { last })
      : fill(copy.pickerPractisedMany ?? '', { n: rec.runs, last });
  };

  const handleBackdropDown = (e: PointerEvent<HTMLDialogElement>) => {
    pressedBackdrop.current = e.target === e.currentTarget;
  };
  const handleBackdropClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
    pressedBackdrop.current = false;
  };

  const maxAyah = activeSurah?.versesCount ?? 1;
  const clampedFrom = Math.min(maxAyah, Math.max(1, fromAyah));
  const clampedTo = Math.min(maxAyah, Math.max(clampedFrom, toAyah));
  const verseCount = clampedTo - clampedFrom + 1;

  const stepFrom = (delta: number) => {
    const next = Math.min(maxAyah, Math.max(1, clampedFrom + delta));
    setFromAyah(next);
    if (next > clampedTo) setToAyah(next);
  };

  const stepTo = (delta: number) => {
    const next = Math.min(maxAyah, Math.max(clampedFrom, clampedTo + delta));
    setToAyah(next);
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape is handled by native dialog onCancel; click only dismisses on backdrop.
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={handleBackdropDown}
      onClick={handleBackdropClick}
    >
      {open ? (
        <div className={styles.panel}>
          <div className={styles.header}>
            <span className={styles.searchIcon} aria-hidden="true">
              <Icon name="search" size={18} />
            </span>
            <h2 id={titleId} className={styles.srOnly}>
              {copy.pickerTitle}
            </h2>
            <input
              ref={searchRef}
              type="search"
              className={styles.input}
              role="combobox"
              aria-expanded={true}
              aria-controls={listId}
              aria-activedescendant={
                filtered[highlightedIdx] ? `${listId}-opt-${filtered[highlightedIdx].number}` : undefined
              }
              aria-label={copy.pickerSearchLabel}
              placeholder={copy.pickerSearchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                // A new query reads its results from the top of the list.
                if (listRef.current) listRef.current.scrollTop = 0;
              }}
              onKeyDown={handleSearchKeyDown}
            />
            <button
              type="button"
              className={styles.close}
              onClick={onClose}
              aria-label={copy.pickerCloseAria}
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className={styles.list}>
              <p className={styles.empty} role="status">
                {fill(copy.pickerNoMatches ?? '', { query: query.trim() })}
              </p>
            </div>
          ) : null}
          <div
            ref={listRef}
            id={listId}
            className={styles.list}
            role="listbox"
            aria-label={copy.pickerSearchLabel}
            hidden={filtered.length === 0}
          >
            {filtered.map((s, idx) => {
              const selected = s.number === activeSurah?.number;
              const highlighted = idx === highlightedIdx;
              const logLine = formatLogLine(s.number);
              return (
                <button
                  key={s.number}
                  id={`${listId}-opt-${s.number}`}
                  data-idx={idx}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={styles.option}
                  data-selected={selected || undefined}
                  data-highlighted={highlighted || undefined}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onClick={() => selectSurah(s)}
                >
                  <span className={styles.badge}>{s.number}</span>
                  <span className={styles.meta}>
                    <span className={styles.title}>{s.name}</span>
                    <span className={styles.sub}>
                      {s.meaning} · {s.versesCount}
                    </span>
                    {logLine ? <span className={styles.logLine}>{logLine}</span> : null}
                  </span>
                  <span lang="ar" dir="rtl" className={styles.arabic}>
                    {s.nameArabic}
                  </span>
                </button>
              );
            })}
          </div>

          {activeSurah ? (
            <div className={styles.controls}>
              <div className={styles.rangeRow}>
                <div className={styles.field}>
                  <label htmlFor={fromId} className={styles.label}>
                    {copy.pickerFromLabel}
                  </label>
                  <div className={styles.stepper}>
                    <button
                      type="button"
                      className={styles.stepBtn}
                      disabled={clampedFrom <= 1}
                      aria-label={`${copy.pickerFromLabel} −`}
                      onClick={() => stepFrom(-1)}
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <input
                      id={fromId}
                      type="number"
                      min={1}
                      max={maxAyah}
                      value={clampedFrom}
                      onChange={(e) => {
                        const val = Math.min(maxAyah, Math.max(1, Number(e.target.value) || 1));
                        setFromAyah(val);
                        if (val > toAyah) setToAyah(val);
                      }}
                      className={styles.numInput}
                    />
                    <button
                      type="button"
                      className={styles.stepBtn}
                      disabled={clampedFrom >= maxAyah}
                      aria-label={`${copy.pickerFromLabel} +`}
                      onClick={() => stepFrom(1)}
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor={toId} className={styles.label}>
                    {copy.pickerToLabel}
                  </label>
                  <div className={styles.stepper}>
                    <button
                      type="button"
                      className={styles.stepBtn}
                      disabled={clampedTo <= clampedFrom}
                      aria-label={`${copy.pickerToLabel} −`}
                      onClick={() => stepTo(-1)}
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <input
                      id={toId}
                      type="number"
                      min={clampedFrom}
                      max={maxAyah}
                      value={clampedTo}
                      onChange={(e) => {
                        const val = Math.min(
                          maxAyah,
                          Math.max(clampedFrom, Number(e.target.value) || clampedFrom),
                        );
                        setToAyah(val);
                      }}
                      className={styles.numInput}
                    />
                    <button
                      type="button"
                      className={styles.stepBtn}
                      disabled={clampedTo >= maxAyah}
                      aria-label={`${copy.pickerToLabel} +`}
                      onClick={() => stepTo(1)}
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </div>
                </div>
              </div>

              <div className={styles.visRow}>
                <span className={styles.label}>{copy.pickerVisibilityLabel}</span>
                <fieldset className={styles.seg} aria-label={copy.pickerVisibilityLabel}>
                  {(
                    [
                      ['hide', copy.visHideAll],
                      ['first', copy.visFirstWord],
                      ['show', copy.visShowAll],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={styles.segBtn}
                      aria-pressed={visibility === val}
                      onClick={() => onVisibilityChange(val)}
                    >
                      {label}
                    </button>
                  ))}
                </fieldset>
              </div>

              <div className={styles.footerRow}>
                <p className={styles.rangeSummary}>
                  {fill(copy.pickerRangeSummary ?? '', {
                    surah: activeSurah.name,
                    from: clampedFrom,
                    to: clampedTo,
                    count: verseCount,
                  })}
                </p>
                <button
                  type="button"
                  className={styles.startBtn}
                  onClick={() =>
                    onStart(
                      { surah: activeSurah.number, fromAyah: clampedFrom, toAyah: clampedTo },
                      visibility,
                    )
                  }
                >
                  <Icon name="mic" size={17} />
                  <span>{copy.pickerStart}</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
