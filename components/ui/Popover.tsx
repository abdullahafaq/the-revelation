'use client';

import { type ReactNode, type ToggleEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import styles from './Popover.module.css';

interface PopoverProps {
  /** Accessible name of the trigger and of the popover. */
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  placement?: 'top' | 'bottom';
  triggerClassName?: string | undefined;
}

// Space between the trigger and the popover, and the closest it may get to a viewport edge.
const GAP = 8;
const MARGIN = 8;

export function Popover({ label, trigger, children, placement = 'bottom', triggerClassName }: PopoverProps) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  // Positioned in JS from the trigger's rect: the popover is in the top layer, so it cannot be positioned relative to the trigger in CSS alone.
  const place = useCallback(() => {
    const anchor = triggerRef.current;
    const popover = popoverRef.current;
    if (!anchor || !popover) return;
    const rect = anchor.getBoundingClientRect();
    const width = popover.offsetWidth;
    const height = popover.offsetHeight;
    const fitsBelow = rect.bottom + GAP + height <= window.innerHeight - MARGIN;
    const fitsAbove = rect.top - GAP - height >= MARGIN;
    const side =
      placement === 'bottom'
        ? fitsBelow || !fitsAbove
          ? 'bottom'
          : 'top'
        : fitsAbove || !fitsBelow
          ? 'top'
          : 'bottom';
    const top = side === 'bottom' ? rect.bottom + GAP : rect.top - GAP - height;
    const centred = rect.left + rect.width / 2 - width / 2;
    const left = Math.min(Math.max(centred, MARGIN), Math.max(MARGIN, window.innerWidth - width - MARGIN));
    popover.style.setProperty('--pop-top', `${top}px`);
    popover.style.setProperty('--pop-left', `${left}px`);
    popover.style.setProperty(
      '--pop-origin',
      `${rect.left + rect.width / 2 - left}px ${side === 'bottom' ? 0 : height}px`,
    );
  }, [placement]);

  useEffect(() => {
    if (!expanded) return;
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [expanded, place]);

  // Before it opens the popover is display:none and measures 0, so it stays invisible
  // (no data-placed) until the toggle event, when it has a size and can be placed.
  function handleBeforeToggle(event: ToggleEvent<HTMLDivElement>) {
    if (event.newState === 'open') delete event.currentTarget.dataset.placed;
  }

  function handleToggle(event: ToggleEvent<HTMLDivElement>) {
    const isOpen = event.newState === 'open';
    setExpanded(isOpen);
    if (isOpen) {
      place();
      event.currentTarget.dataset.placed = '';
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={[styles.trigger, triggerClassName].filter(Boolean).join(' ')}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={expanded}
        popoverTarget={id}
      >
        {trigger}
      </button>
      <div
        ref={popoverRef}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        className={styles.popover}
        onBeforeToggle={handleBeforeToggle}
        onToggle={handleToggle}
      >
        {children}
      </div>
    </>
  );
}
