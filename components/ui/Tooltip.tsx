'use client';

import {
  cloneElement,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  useEffect,
  useId,
  useState,
} from 'react';
import styles from './Tooltip.module.css';

interface TooltipProps {
  content: string;
  /** The trigger: one focusable element, which receives `aria-describedby`. */
  children: ReactElement<HTMLAttributes<HTMLElement>>;
}

type Source = 'hover' | 'focus' | null;

export function Tooltip({ content, children }: TooltipProps) {
  const id = useId();
  const [source, setSource] = useState<Source>(null);

  function handlePointerEnter(event: PointerEvent) {
    // Touch has no hover; a tap would otherwise leave the tip stuck open.
    if (event.pointerType === 'touch') return;
    setSource((current) => current ?? 'hover');
  }

  function handleFocus(event: FocusEvent) {
    // Only keyboard focus: a mouse click also focuses, and must not pin the tip.
    if (event.target.matches(':focus-visible')) setSource('focus');
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') setSource(null);
  }

  // A tip shown by hover must close on Escape too, wherever focus is (WCAG 1.4.13).
  useEffect(() => {
    if (source !== 'hover') return;
    const close = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setSource(null);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [source]);

  const describedBy = [children.props['aria-describedby'], id].filter(Boolean).join(' ');

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a wrapper that only listens for its trigger's hover, focus and Escape.
    <span
      className={styles.wrap}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={() => setSource((current) => (current === 'hover' ? null : current))}
      onFocus={handleFocus}
      onBlur={() => setSource(null)}
      onKeyDown={handleKeyDown}
    >
      {cloneElement(children, { 'aria-describedby': describedBy })}
      <span id={id} role="tooltip" className={styles.tip} data-open={source ?? undefined}>
        <span className={styles.bubble}>{content}</span>
      </span>
    </span>
  );
}
