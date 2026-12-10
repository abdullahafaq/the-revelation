'use client';

import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { closeDua } from '@/lib/duas/hash-nav';
import { duaHref } from '@/lib/quran/route-params';
import { MODAL_OPEN } from '@/lib/ui/modal';
import { useDuasSession } from './DuasSession';

interface DuasSwitchProps {
  /** The hero and the people or needs, shown when no dua is open. */
  list: ReactNode;
  /** The hero and the reading card of the open dua. */
  dua: ReactNode;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

/** The list or one dua's card, by the page's fragment; Escape goes back to the list. */
export function DuasSwitch({ list, dua }: DuasSwitchProps) {
  const { openId, listScroll } = useDuasSession();
  const arrived = useRef(false);
  const previous = useRef<string | null>(null);

  // A new dua starts at the top; the list comes back to where it was left. The control that was
  // followed is gone, so keyboard focus returns to the card that opened the dua, or else to the
  // start of the page rather than to its end.
  useLayoutEffect(() => {
    const closed = previous.current;
    previous.current = openId;
    if (!arrived.current) {
      arrived.current = true;
      return;
    }
    window.scrollTo(0, openId === null ? listScroll.current : 0);
    // Focus is lost when it fell to the page or to the start we parked it at on the way in.
    const main = document.getElementById('main');
    if (document.activeElement !== document.body && document.activeElement !== main) return;
    const card =
      openId === null && closed !== null
        ? document.querySelector<HTMLElement>(`a[href="${duaHref(closed)}"]`)
        : null;
    (card ?? main)?.focus({ preventScroll: true });
  }, [openId, listScroll]);

  useEffect(() => {
    if (openId === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // A sheet or dialog over the page takes its own Escape.
      if (isTyping(event.target) || document.querySelector(MODAL_OPEN)) return;
      closeDua();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId]);

  return openId === null ? list : dua;
}
