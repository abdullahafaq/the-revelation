'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { SearchChapter } from '@/lib/search/types';
import { MODAL_OPEN } from '@/lib/ui/modal';

interface SearchContextValue {
  isOpen: boolean;
  chapters: SearchChapter[] | null;
  open: () => void;
  close: (options?: { restoreFocus?: boolean }) => void;
  prefetchChapters: () => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function SearchProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [chapters, setChapters] = useState<SearchChapter[] | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const fetchingRef = useRef(false);
  const loadedRef = useRef(false);

  const prefetchChapters = useCallback(() => {
    if (loadedRef.current || fetchingRef.current) return;
    fetchingRef.current = true;
    fetch('/api/search/chapters')
      .then((res) => (res.ok ? (res.json() as Promise<{ chapters?: SearchChapter[] }>) : null))
      .then((payload) => {
        if (payload?.chapters && Array.isArray(payload.chapters)) {
          loadedRef.current = true;
          setChapters(payload.chapters);
        }
      })
      .catch(() => {
        // Surah numbers, verse keys and juz still work from meta.json; retry on next open.
      })
      .finally(() => {
        fetchingRef.current = false;
      });
  }, []);

  const open = useCallback(() => {
    const active = document.activeElement;
    triggerRef.current = active instanceof HTMLElement ? active : null;
    setIsOpen(true);
    prefetchChapters();
  }, [prefetchChapters]);

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setIsOpen(false);
    if (options?.restoreFocus !== false) {
      const target = triggerRef.current;
      triggerRef.current = null;
      if (target?.isConnected) {
        requestAnimationFrame(() => target.focus({ preventScroll: true }));
      }
    } else {
      triggerRef.current = null;
    }
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && (event.key === 'k' || event.key === 'K')) {
        if (!isOpen && document.querySelector(MODAL_OPEN)) return;
        event.preventDefault();
        if (isOpen) close();
        else open();
        return;
      }
      if (
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isOpen &&
        !isEditableTarget(event.target) &&
        !document.querySelector(MODAL_OPEN)
      ) {
        event.preventDefault();
        open();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, open, close]);

  const value = useMemo(
    () => ({ isOpen, chapters, open, close, prefetchChapters }),
    [isOpen, chapters, open, close, prefetchChapters],
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

/** Returns null when rendered outside SearchProvider (e.g. standalone styleguide previews). */
export function useSearch(): SearchContextValue | null {
  return useContext(SearchContext);
}
