'use client';

import { createContext, type ReactNode, useCallback, useContext, useEffect, useReducer, useRef } from 'react';
import { initialToastState, remainingAfterPause, type ToastInput, toastReducer } from '@/lib/ui/toast-queue';
import styles from './Toast.module.css';

type ShowToast = (input: ToastInput) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <ToastProvider>');
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(toastReducer, initialToastState);
  const timer = useRef<number | undefined>(undefined);
  const remaining = useRef(0);
  const startedAt = useRef(0);
  const holds = useRef({ hover: false, focus: false });
  // Where focus was before it moved into the toast, so the action can hand it back.
  const returnFocus = useRef<HTMLElement | null>(null);
  const current = state.current;
  const currentId = current?.id;
  const currentDuration = current?.durationMs;

  const show = useCallback<ShowToast>((input) => dispatch({ type: 'show', input }), []);

  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  const run = useCallback(
    (id: number, ms: number) => {
      stop();
      remaining.current = ms;
      startedAt.current = performance.now();
      timer.current = window.setTimeout(() => dispatch({ type: 'dismiss', id }), ms);
    },
    [stop],
  );

  useEffect(() => {
    if (currentId === undefined || currentDuration === undefined) return;
    holds.current = { hover: false, focus: false };
    run(currentId, currentDuration);
    return stop;
  }, [currentId, currentDuration, run, stop]);

  function hold(kind: 'hover' | 'focus', on: boolean) {
    if (currentId === undefined) return;
    const wasHeld = holds.current.hover || holds.current.focus;
    holds.current[kind] = on;
    const isHeld = holds.current.hover || holds.current.focus;
    if (!wasHeld && isHeld) {
      stop();
      remaining.current = remainingAfterPause(remaining.current, startedAt.current, performance.now());
    } else if (wasHeld && !isHeld) {
      run(currentId, remaining.current);
    }
  }

  const action = current?.action;

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {current ? (
          // biome-ignore lint/a11y/noStaticElementInteractions: hover and focus only pause the auto-hide timer.
          <div
            key={current.id}
            className={styles.toast}
            onMouseEnter={() => hold('hover', true)}
            onMouseLeave={() => hold('hover', false)}
            onFocus={(event) => {
              if (
                event.relatedTarget instanceof HTMLElement &&
                !event.currentTarget.contains(event.relatedTarget)
              ) {
                returnFocus.current = event.relatedTarget;
              }
              hold('focus', true);
            }}
            onBlur={() => hold('focus', false)}
          >
            <span className={styles.dot} aria-hidden="true" />
            <span className={styles.message}>{current.message}</span>
            {action ? (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  action.onAction();
                  dispatch({ type: 'dismiss', id: current.id });
                  // The toast unmounts, so put focus back rather than dropping it onto the page.
                  const target = returnFocus.current?.isConnected
                    ? returnFocus.current
                    : document.getElementById('main');
                  target?.focus();
                  returnFocus.current = null;
                }}
              >
                {action.label}
              </button>
            ) : (
              <span className={styles.spacer} />
            )}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
