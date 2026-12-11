'use client';

import { type KeyboardEvent, type ToggleEvent, useId, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import styles from './VerseMenu.module.css';

export interface VerseMenuItem {
  label: string;
  icon: IconName;
  /** A link (Report an error) opens in a new tab; everything else is an action. */
  href?: string;
  onSelect?(): void;
  /** Shown only on phones, where the row has no room for that button. */
  narrowOnly?: boolean;
}

interface VerseMenuProps {
  label: string;
  items: VerseMenuItem[];
  triggerClassName: string | undefined;
}

/** The items on screen: the phone-only ones are display:none on wider screens. */
function visibleItems(menu: HTMLElement): HTMLElement[] {
  return [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter(
    (el) => el.getClientRects().length > 0,
  );
}

const GAP = 6;
const MARGIN = 8;

/** The ⋯ menu on a verse row: a top-layer popover with menu semantics and arrow-key movement. */
export function VerseMenu({ label, items, triggerClassName }: VerseMenuProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  function place() {
    const anchor = trigger.current?.getBoundingClientRect();
    const el = menu.current;
    if (!anchor || !el) return;
    const below = anchor.bottom + GAP + el.offsetHeight <= window.innerHeight - MARGIN;
    const top = below ? anchor.bottom + GAP : Math.max(MARGIN, anchor.top - GAP - el.offsetHeight);
    const left = Math.max(
      MARGIN,
      Math.min(anchor.right - el.offsetWidth, window.innerWidth - el.offsetWidth - MARGIN),
    );
    el.style.setProperty('--menu-top', `${top}px`);
    el.style.setProperty('--menu-left', `${left}px`);
  }

  function onToggle(event: ToggleEvent<HTMLDivElement>) {
    const isOpen = event.newState === 'open';
    setOpen(isOpen);
    if (!isOpen) return;
    place();
    visibleItems(event.currentTarget)[0]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const all = visibleItems(event.currentTarget);
    const at = all.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => all[(i + all.length) % all.length]?.focus();
    if (event.key === 'ArrowDown') go(at + 1);
    else if (event.key === 'ArrowUp') go(at - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(all.length - 1);
    else if (event.key === 'Tab') menu.current?.hidePopover();
    else return;
    event.preventDefault();
  }

  function close() {
    menu.current?.hidePopover();
    trigger.current?.focus();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={triggerClassName}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        popoverTarget={id}
      >
        <Icon name="more" size={17} style={{ strokeWidth: 2.6 }} />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className={styles.menu}
        onToggle={onToggle}
        onKeyDown={onKeyDown}
      >
        {items.map((item) =>
          item.href ? (
            <a
              key={item.label}
              role="menuitem"
              className={styles.item}
              href={item.href}
              target={item.href.startsWith('/') || item.href.startsWith('mailto:') ? undefined : '_blank'}
              rel={
                item.href.startsWith('/') || item.href.startsWith('mailto:')
                  ? undefined
                  : 'noopener noreferrer'
              }
              onClick={close}
            >
              <Icon name={item.icon} size={15} />
              {item.label}
            </a>
          ) : (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={item.narrowOnly ? `${styles.item} ${styles.narrow}` : styles.item}
              onClick={() => {
                close();
                item.onSelect?.();
              }}
            >
              <Icon name={item.icon} size={15} />
              {item.label}
            </button>
          ),
        )}
      </div>
    </>
  );
}
