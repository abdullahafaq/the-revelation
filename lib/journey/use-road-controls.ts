'use client';

import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useState,
} from 'react';
import { MODAL_OPEN } from '../ui/modal.ts';
import type { JourneyMode } from './layout-types.ts';
import { focusGlideX, roadKey, stopKey } from './road-input.ts';
import type { RoadPlaced } from './use-road-arrival.ts';
import type { RoadMotion } from './use-road-motion.ts';
import type { StopCardState } from './use-stop-card.ts';

// The board's glides for a stop taking focus near the edge, and for Home/End.
const FOCUS_GLIDE_MS = 500;
const KEY_GLIDE_MS = 700;

// The road leaves keys a control already used, and keys aimed at a menu or a dialog (the reader's rule).
const keyTaken = (e: globalThis.KeyboardEvent) =>
  e.defaultPrevented ||
  e.metaKey ||
  e.ctrlKey ||
  e.altKey ||
  (e.target instanceof Element &&
    !!e.target.closest('[role="radiogroup"], [role="menu"], [role="dialog"]')) ||
  !!document.querySelector(MODAL_OPEN);

// Keys move the road only when nothing that takes keys has focus: the page, or a plain container
// that a click focused (such as <main>). The chapter list and the strip have keys of their own.
const onControl = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest('a, button, input, select, textarea, [contenteditable], [role="slider"], nav');

const stopEl = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>('[data-stop]') : null;

const focusStop = (id: number) => document.getElementById(`jstop-${id}`)?.focus({ preventScroll: true });

interface Options {
  placed: RefObject<RoadPlaced | null>;
  motion: RoadMotion;
  card: StopCardState;
  /** The stop in the tab order before any has been focused. */
  firstTabbable: number | null;
  /** The road shown: a stop focused on the other road no longer holds the tab stop. */
  mode: JourneyMode;
}

/**
 * The stops and the card from the keyboard and the pointer (owner answer 4):
 * - ←/→ move focus between stops (roving tabindex), Home/End to the first and last, Page keys
 *   move the road; a stop taking focus near the edge glides in.
 * - With no control focused, ←/→, Page keys and Home/End move the road itself (board onKey).
 * - Escape closes the card, putting focus back on its stop when it was inside the card.
 * - Hover previews a card without touching focus; a click on the open road closes a pinned one.
 */
export function useRoadControls({ placed, motion, card, firstTabbable, mode }: Options) {
  const [roving, setRoving] = useState<{ id: number; mode: JourneyMode } | null>(null);
  const stopAt = (target: EventTarget | null) => {
    const el = stopEl(target);
    return el ? placed.current?.layout.stops[Number(el.dataset.stop)] : undefined;
  };

  const { close } = card;
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const at = placed.current;
      if (!at || keyTaken(e)) return;
      if (e.key === 'Escape') return close();
      if (onControl(e.target)) return;
      const k = roadKey(e.key, at.layout);
      if (!k) return;
      e.preventDefault();
      if (k.kind === 'nudge') motion.follow(motion.target() + k.by);
      else motion.glide(k.to, KEY_GLIDE_MS);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [placed, motion, close]);

  const track = {
    onFocus(e: FocusEvent<HTMLElement>) {
      const s = stopAt(e.target);
      const at = placed.current;
      if (!s || !at) return;
      setRoving({ id: s.id, mode: at.layout.mode });
      const to = focusGlideX(at.layout, s.index, motion.x());
      if (to !== null) motion.glide(to, FOCUS_GLIDE_MS);
    },
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      const at = placed.current;
      if (!at) return;
      if (e.key === 'Escape' && card.open !== null) {
        e.preventDefault();
        const id = card.open;
        // Focus goes back to the card's stop only from inside the card; on a stop it stays put, so an
        // up-next or hover card closing never moves the reader (or the roving tab stop).
        const inCard = e.target instanceof Element && !!e.target.closest('[data-card]');
        card.close();
        if (inCard) focusStop(id);
        return;
      }
      const s = e.target instanceof HTMLButtonElement ? stopAt(e.target) : undefined;
      if (!s) return;
      const next = at.layout.stops[stopKey(e.key, s.index, at.layout.stops.length) ?? -1];
      if (next) {
        e.preventDefault();
        card.follow(next.id);
        focusStop(next.id);
        return;
      }
      const k = e.key === 'PageUp' || e.key === 'PageDown' ? roadKey(e.key, at.layout) : null;
      if (k?.kind !== 'nudge') return;
      e.preventDefault();
      motion.follow(motion.target() + k.by);
    },
  };

  const viewport = {
    onPointerOver(e: PointerEvent<HTMLElement>) {
      if (e.pointerType === 'touch' || !(e.target instanceof Element)) return;
      if (e.target.closest('[data-card]')) return card.keep();
      const s = stopAt(e.target);
      if (s) card.hover(s.id);
    },
    onPointerOut(e: PointerEvent<HTMLElement>) {
      const to = e.relatedTarget instanceof Element ? e.relatedTarget : null;
      if (!to?.closest('[data-stop], [data-card]')) card.hover(null);
    },
    onClick(e: MouseEvent<HTMLElement>) {
      if (e.target instanceof Element && e.target.closest('[data-stop], [data-card], button, a')) return;
      if (card.pinned !== null) card.close();
    },
  };

  return { tabbable: roving?.mode === mode ? roving.id : firstTabbable, track, viewport };
}
