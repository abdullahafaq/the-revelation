'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/Icon';
import type { TranslationSegment } from '@/lib/text/html-to-text';
import { fill } from '@/lib/text/template';
import styles from './TranslationText.module.css';

interface FootnoteLabels {
  footnoteAria: string;
  footnoteTitle: string;
  footnoteLoading: string;
  footnoteError: string;
  footnoteRetry: string;
  footnoteCloseAria: string;
}

interface TranslationTextProps {
  text: string;
  segments?: readonly TranslationSegment[] | undefined;
  labels?: FootnoteLabels | undefined;
}

const footnoteCache = new Map<number, string>();
const MARGIN = 12;
const GAP = 8;

/**
 * Renders a verse translation with inline superscript footnote buttons (D-142).
 * Tapping or hovering a marker opens a viewport-clamped glass popover that fetches the QF footnote on demand.
 */
export function TranslationText({ text, segments, labels }: TranslationTextProps) {
  const [openId, setOpenId] = useState<{ id: number; label: string } | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error' } | { status: 'ready'; text: string }
  >({ status: 'loading' });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHoverTimer = useCallback(() => {
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  }, []);

  const fetchFootnote = useCallback(async (id: number) => {
    const cached = footnoteCache.get(id);
    if (cached !== undefined) {
      setState({ status: 'ready', text: cached });
      return;
    }
    setState({ status: 'loading' });
    try {
      const res = await fetch(`/api/footnote/${id}`);
      if (!res.ok) throw new Error('bad status');
      const data = (await res.json()) as { id: number; text: string };
      footnoteCache.set(id, data.text);
      setState({ status: 'ready', text: data.text });
    } catch {
      setState({ status: 'error' });
    }
  }, []);

  const place = useCallback((el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const popW = Math.min(320, window.innerWidth - MARGIN * 2);
    const popH = 160;
    const left = Math.max(
      MARGIN,
      Math.min(rect.left - popW / 2 + rect.width / 2, window.innerWidth - popW - MARGIN),
    );
    const fitsBelow = rect.bottom + GAP + popH <= window.innerHeight - MARGIN;
    const top = fitsBelow ? rect.bottom + GAP : Math.max(MARGIN, rect.top - GAP - popH);
    setPos({ top, left });
  }, []);

  const openFootnote = useCallback(
    (id: number, label: string, el: HTMLButtonElement) => {
      clearHoverTimer();
      triggerRef.current = el;
      place(el);
      setOpenId({ id, label });
      void fetchFootnote(id);
    },
    [clearHoverTimer, fetchFootnote, place],
  );

  const close = useCallback(() => {
    clearHoverTimer();
    setOpenId(null);
  }, [clearHoverTimer]);

  const scheduleHoverClose = useCallback(() => {
    clearHoverTimer();
    hoverCloseTimer.current = setTimeout(() => setOpenId(null), 180);
  }, [clearHoverTimer]);

  useEffect(() => {
    if (!openId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        triggerRef.current?.focus();
      }
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (target && !popoverRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        close();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openId, close]);

  useEffect(() => () => clearHoverTimer(), [clearHoverTimer]);

  if (!segments || segments.length === 0) {
    return <>{text}</>;
  }

  return (
    <>
      {segments.map((seg) =>
        seg.kind === 'text' ? (
          <Fragment key={`t-${seg.text}`}>{seg.text}</Fragment>
        ) : (
          <button
            key={`f-${seg.id}`}
            type="button"
            className={styles.marker}
            aria-expanded={openId?.id === seg.id}
            aria-label={labels ? fill(labels.footnoteAria, { n: seg.label }) : `Footnote ${seg.label}`}
            onClick={(e) => {
              if (openId?.id === seg.id) {
                close();
              } else {
                openFootnote(seg.id, seg.label, e.currentTarget);
              }
            }}
            onMouseEnter={(e) => {
              if (window.matchMedia('(hover: hover)').matches) {
                openFootnote(seg.id, seg.label, e.currentTarget);
              }
            }}
            onMouseLeave={() => {
              if (window.matchMedia('(hover: hover)').matches) {
                scheduleHoverClose();
              }
            }}
          >
            {seg.label}
          </button>
        ),
      )}

      {/* Portalled to <body>: the translation is a <p>, which can't hold the card's blocks, and the
          card then stacks above every verse row (D-142). */}
      {openId
        ? createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label={
                labels ? fill(labels.footnoteTitle, { n: openId.label }) : `Footnote ${openId.label}`
              }
              className={styles.popover}
              style={{ top: pos.top, left: pos.left }}
              onMouseEnter={clearHoverTimer}
              onMouseLeave={() => {
                if (window.matchMedia('(hover: hover)').matches) {
                  scheduleHoverClose();
                }
              }}
            >
              <div className={styles.popHead}>
                <span className={styles.popKicker}>
                  {labels ? fill(labels.footnoteTitle, { n: openId.label }) : `Footnote ${openId.label}`}
                </span>
                <button
                  type="button"
                  className={styles.closeBtn}
                  aria-label={labels?.footnoteCloseAria ?? 'Close footnote'}
                  onClick={() => {
                    close();
                    triggerRef.current?.focus();
                  }}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
              {state.status === 'loading' ? (
                <div
                  className={styles.skel}
                  role="status"
                  aria-label={labels?.footnoteLoading ?? 'Loading'}
                />
              ) : state.status === 'error' ? (
                <div>
                  <p className={styles.popText}>{labels?.footnoteError ?? "Couldn't load this footnote."}</p>
                  <button
                    type="button"
                    className={styles.retryBtn}
                    onClick={() => void fetchFootnote(openId.id)}
                  >
                    {labels?.footnoteRetry ?? 'Try again'}
                  </button>
                </div>
              ) : (
                <p className={`${styles.popText} notranslate`} translate="no">
                  {state.text}
                </p>
              )}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
