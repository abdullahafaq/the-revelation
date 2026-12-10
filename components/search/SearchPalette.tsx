'use client';

import { useRouter } from 'next/navigation';
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { MAX_SEARCH_QUERY, parseQuery, resolveParsedQuery, shouldSearchWords } from '@/lib/search/query';
import { buildLocalResults, buildSurahRows, buildWordResults } from '@/lib/search/results';
import type { SearchCopy, SearchResultItem, SearchStaticData, WordMatch } from '@/lib/search/types';
import { seasonFor } from '@/lib/season/hijri';
import { fill } from '@/lib/text/template';
import { parsePreview } from '@/lib/today/preview';
import { useNarrow } from '@/lib/ui/use-narrow';
import styles from './SearchPalette.module.css';
import { useSearch } from './SearchProvider';

const PALETTE_WORD_LIMIT = 5;
const WORD_DEBOUNCE_MS = 250;

interface SearchPaletteProps {
  data: SearchStaticData;
  copy: SearchCopy;
}

type WordState =
  | { status: 'idle'; matches: WordMatch[]; surahs: number[] }
  | { status: 'loading'; matches: WordMatch[]; surahs: number[] }
  | { status: 'done'; matches: WordMatch[]; surahs: number[] }
  | { status: 'error'; matches: WordMatch[]; surahs: number[] };

export function SearchPalette({ data, copy }: SearchPaletteProps) {
  const ctx = useSearch();
  const progress = useProgress();
  const router = useRouter();
  const narrow = useNarrow();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pressedBackdrop = useRef(false);

  const listId = useId();
  const wordsHeadingId = useId();
  const [query, setQuery] = useState('');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [lastSession, setLastSession] = useState<{ surah: number; ayah: number } | null>(null);
  const [ramadanNight, setRamadanNight] = useState<number | null>(null);
  const [wordState, setWordState] = useState<WordState>({ status: 'idle', matches: [], surahs: [] });
  const [retryTick, setRetryTick] = useState(0);

  const isOpen = ctx?.isOpen ?? false;
  const chapters = ctx?.chapters ?? null;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      inputRef.current?.focus({ preventScroll: true });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Prevent background page scroll while the palette is open.
  useEffect(() => {
    if (!isOpen) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [isOpen]);

  // Reset the query only when the palette opens (never when `progress` swaps on sign-in/refresh).
  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveKey(null);
    setWordState({ status: 'idle', matches: [], surahs: [] });
    const preview = parsePreview(window.location.search);
    const season = seasonFor(new Date(), { previewRamadan: preview.season === 'ramadan' });
    setRamadanNight(season.ramadan ? season.night : null);
  }, [isOpen]);

  // Load Continue separately so an account refresh never wipes the reader's typed query.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    progress
      .getLastSession()
      .then((session) => {
        if (!cancelled) setLastSession(session ? { surah: session.surah, ayah: session.ayah } : null);
      })
      .catch(() => {
        if (!cancelled) setLastSession(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, progress]);

  const parsed = useMemo(
    () => resolveParsedQuery(parseQuery(query), chapters, data.search.aliases),
    [query, chapters, data.search.aliases],
  );
  const wantsWords = shouldSearchWords(parsed);
  const wordQuery = parsed.kind === 'text' ? parsed.raw : '';

  // Debounced QF word search with abort on every keystroke or close.
  // biome-ignore lint/correctness/useExhaustiveDependencies: retryTick retriggers the fetch on Try again.
  useEffect(() => {
    if (!isOpen || !wantsWords) {
      setWordState({ status: 'idle', matches: [], surahs: [] });
      return;
    }
    const controller = new AbortController();
    setWordState({ status: 'loading', matches: [], surahs: [] });
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(wordQuery)}&limit=${PALETTE_WORD_LIMIT}`, {
        signal: controller.signal,
      })
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{ results?: WordMatch[]; surahs?: number[] }>)
            : Promise.reject(new Error('upstream')),
        )
        .then((payload) => {
          if (controller.signal.aborted) return;
          setWordState({
            status: 'done',
            matches: Array.isArray(payload.results) ? payload.results : [],
            surahs: Array.isArray(payload.surahs) ? payload.surahs : [],
          });
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setWordState({ status: 'error', matches: [], surahs: [] });
        });
    }, WORD_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, wantsWords, wordQuery, retryTick]);

  const localItems = useMemo(() => {
    const local = buildLocalResults({
      query,
      parsed,
      chapters,
      context: { lastSession, ramadanNight },
      data,
      copy,
    });
    if (local.length === 0 && wordState.surahs.length > 0) {
      return buildSurahRows(wordState.surahs, chapters, copy);
    }
    return local;
  }, [query, parsed, chapters, lastSession, ramadanNight, data, copy, wordState.surahs]);

  const wordItems = useMemo(
    () => buildWordResults(wordState.matches, chapters, copy, PALETTE_WORD_LIMIT),
    [wordState.matches, chapters, copy],
  );

  const allItems = useMemo(() => [...localItems, ...wordItems], [localItems, wordItems]);
  // Track the highlighted row by id so late-arriving rows (e.g. Continue) don't jump the selection.
  const activeItem = useMemo(() => {
    if (allItems.length === 0) return undefined;
    return (activeKey ? allItems.find((item) => item.id === activeKey) : undefined) ?? allItems[0];
  }, [allItems, activeKey]);
  const activeId = activeItem ? `pal-${activeItem.id}` : undefined;

  useEffect(() => {
    if (!isOpen || !activeId) return;
    document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeId]);

  const navigate = useCallback(
    (item: SearchResultItem) => {
      ctx?.close({ restoreFocus: false });
      router.push(item.href);
    },
    [ctx, router],
  );

  function handleCancel(event: SyntheticEvent) {
    event.preventDefault();
    ctx?.close();
  }

  function handleBackdropPointerDown(event: PointerEvent<HTMLDialogElement>) {
    pressedBackdrop.current = event.target === event.currentTarget;
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (pressedBackdrop.current && event.target === event.currentTarget) ctx?.close();
    pressedBackdrop.current = false;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (allItems.length === 0) return;
      const idx = activeItem ? allItems.indexOf(activeItem) : -1;
      const next = allItems[Math.min(allItems.length - 1, idx + 1)];
      if (next) setActiveKey(next.id);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (allItems.length === 0) return;
      const idx = activeItem ? allItems.indexOf(activeItem) : 0;
      const prev = allItems[Math.max(0, idx - 1)];
      if (prev) setActiveKey(prev.id);
    } else if (event.key === 'Enter') {
      if (event.nativeEvent.isComposing) return;
      event.preventDefault();
      if (activeItem) navigate(activeItem);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      ctx?.close();
    }
  }

  const showWordStatus = wantsWords && (wordState.status === 'loading' || wordState.status === 'error');
  const showEmpty =
    query.trim() !== '' &&
    localItems.length === 0 &&
    wordItems.length === 0 &&
    wordState.status !== 'loading' &&
    wordState.status !== 'error';

  const statusText = useMemo(() => {
    if (!isOpen) return '';
    if (wordState.status === 'loading') return copy.wordsLoading ?? '';
    if (showEmpty) return copy.searchNoMatches ?? '';
    if (allItems.length === 1) return copy.resultsCountOne ?? '';
    return fill(copy.resultsCount ?? '', { n: allItems.length });
  }, [isOpen, wordState.status, showEmpty, allItems.length, copy]);

  function renderOption(item: SearchResultItem) {
    const selected = activeItem?.id === item.id;
    const isVerseKeyBadge = item.isQuranText === true;
    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard navigation is handled by the combobox input via aria-activedescendant.
      <div
        key={item.id}
        id={`pal-${item.id}`}
        role="option"
        tabIndex={-1}
        aria-selected={selected}
        className={styles.option}
        data-selected={selected || undefined}
        onClick={() => navigate(item)}
        onMouseMove={() => {
          if (activeKey !== item.id) setActiveKey(item.id);
        }}
      >
        <span aria-hidden="true" className={isVerseKeyBadge ? styles.badgeWide : styles.badge}>
          {item.badge}
        </span>
        <span className={styles.meta}>
          <span className={styles.title}>{item.title}</span>
          <span className={item.isQuranText ? styles.subQuran : styles.sub}>{item.sub}</span>
        </span>
        {item.arabic ? (
          <span lang="ar" dir="rtl" className={styles.arabic}>
            {item.arabic}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape is handled by native cancel and input keydown; click only dismisses on backdrop.
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={copy.dialogAria}
      onCancel={handleCancel}
      onPointerDown={handleBackdropPointerDown}
      onClick={handleBackdropClick}
    >
      {isOpen ? (
        <div className={styles.panel}>
          <div className={styles.header}>
            <span className={styles.searchIcon} aria-hidden="true">
              <Icon name="search" size={20} />
            </span>
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={allItems.length > 0}
              aria-controls={listId}
              aria-activedescendant={activeId}
              aria-autocomplete="list"
              aria-label={copy.inputAria}
              placeholder={copy.inputPlaceholder}
              maxLength={MAX_SEARCH_QUERY}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveKey(null);
              }}
              onKeyDown={handleKeyDown}
              className={styles.input}
            />
            <button type="button" onClick={() => ctx?.close()} className={styles.close}>
              {narrow ? copy.closeCancel : copy.closeEsc}
            </button>
          </div>

          <div className={styles.list}>
            <div id={listId} role="listbox" aria-label={copy.resultsAria}>
              {localItems.map((item) => renderOption(item))}

              {wordItems.length > 0 ? (
                // biome-ignore lint/a11y/useSemanticElements: ARIA listbox groups use role="group" with aria-labelledby, not <fieldset>.
                <div
                  role="group"
                  aria-labelledby={wordsHeadingId}
                  className={localItems.length > 0 ? styles.wordGroup : styles.wordGroupOnly}
                >
                  <p id={wordsHeadingId} role="presentation" className={styles.sectionLabel}>
                    {copy.wordsHeading}
                  </p>
                  {wordItems.map((item) => renderOption(item))}
                </div>
              ) : null}
            </div>

            {showEmpty ? <p className={styles.empty}>{copy.searchNoMatches}</p> : null}

            {showWordStatus ? (
              <div className={localItems.length > 0 ? styles.wordGroup : styles.wordGroupOnly}>
                <p className={styles.sectionLabel}>{copy.wordsHeading}</p>
                {wordState.status === 'loading' ? (
                  <div
                    className={styles.skeletons}
                    role="status"
                    aria-busy="true"
                    aria-label={copy.wordsLoading}
                  >
                    <div className={styles.skeletonRow}>
                      <Skeleton width={48} height={36} shape="pill" />
                      <div className={styles.skeletonText}>
                        <Skeleton width="35%" height={14} shape="text" />
                        <Skeleton width="88%" height={12} shape="text" />
                      </div>
                    </div>
                    <div className={styles.skeletonRow}>
                      <Skeleton width={48} height={36} shape="pill" />
                      <div className={styles.skeletonText}>
                        <Skeleton width="28%" height={14} shape="text" />
                        <Skeleton width="76%" height={12} shape="text" />
                      </div>
                    </div>
                  </div>
                ) : null}
                {wordState.status === 'error' ? (
                  <div className={styles.wordError}>
                    <span>{copy.wordsError}</span>
                    <button
                      type="button"
                      className={styles.retry}
                      onClick={() => {
                        setRetryTick((t) => t + 1);
                        inputRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      {copy.wordsRetry}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
            {statusText}
          </p>

          {!narrow ? <p className={styles.footer}>{copy.keyboardHint}</p> : null}
        </div>
      ) : null}
    </dialog>
  );
}
