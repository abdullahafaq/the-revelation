'use client';

import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MODAL_OPEN } from '../ui/modal.ts';
import type { JourneyMode, RoadLayout } from './layout-types.ts';
import { mobileRoadView, type RoadView } from './road-view.ts';
import { anchoredTop, arrivalTop, nearestStopAt, stopTop } from './scroll.ts';
import { BREATHE_AFTER_MS, FLOW_AFTER_MS, type RoadAnchor } from './use-road-arrival.ts';

// The board counts the page as scrolled past 8 px (X.scrolled).
const SCROLLED_PX = 8;
// Keys that scroll the page: pressing one before the arrival counts as the reader scrolling.
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);

interface Options {
  layout: RoadLayout | null;
  /** The road shown; picking the other one arrives afresh. */
  mode: JourneyMode;
  /** The sideways road shows instead (≥ 768 px); otherwise a missing layout is only being measured. */
  away: boolean;
  /** The reader's progress is known. */
  resolved: boolean;
  /** The road's box: its top on the page is y = 0 of the layout. */
  rootRef: RefObject<HTMLElement | null>;
  anchor: RefObject<RoadAnchor | null>;
  reduced: boolean;
  /** What the chrome shows (the chapter in view, the paintings), each time it may have changed. */
  onView: (view: RoadView) => void;
}

/**
 * Places the page on the road down it. The first layout that knows the reader's place scrolls the
 * window to it (board `arrive`: the current stop at 46 % of the screen, smooth unless motion is
 * reduced), unless the reader has already scrolled or the URL has a hash (approval change D). A
 * page coming from the desktop road opens at the stop the reader was at. Later layouts keep the
 * stop nearest the middle of the screen at the same height (approval change C). Picking the other
 * road arrives again, wherever the reader had scrolled (the board's `_fresh`). `past` is true
 * once the road's end has risen above the middle of the screen, so the fixed chrome can step aside
 * for the footer.
 */
export function useMobileRoad({ layout, mode, away, resolved, rootRef, anchor, reduced, onView }: Options) {
  const [flow, setFlow] = useState(false);
  const [breathe, setBreathe] = useState(false);
  const [past, setPast] = useState(false);
  const placed = useRef<RoadLayout | null>(null);
  const arrived = useRef(false);
  const touched = useRef(false);
  const road = useRef(mode);
  // The reader picked this road: its arrival runs even though they had scrolled.
  const picked = useRef(false);
  // Where a smooth scroll of ours is heading; paintings and the scene are judged there.
  const aim = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const settings = useRef({ reduced, onView });
  useEffect(() => {
    settings.current = { reduced, onView };
  });

  const trackTop = useCallback(
    () => (rootRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY,
    [rootRef],
  );

  const report = useCallback(() => {
    const lay = placed.current;
    const box = rootRef.current?.getBoundingClientRect();
    setPast(!!lay && !!box && box.bottom < window.innerHeight / 2);
    if (!lay || !arrived.current) return;
    const top = window.scrollY - trackTop();
    const viewH = window.innerHeight;
    if (aim.current !== null && Math.abs(top - aim.current) < 2) aim.current = null;
    settings.current.onView(mobileRoadView(lay, top, aim.current ?? top, viewH));
    const s = lay.stops[nearestStopAt(top + viewH / 2, lay)];
    if (s) anchor.current = { id: s.id, road: 'mobile' };
  }, [trackTop, anchor, rootRef]);

  /** Scrolls the page smoothly (or at once under reduced motion) to `top` down the road. */
  const scrollTo = useCallback(
    (top: number) => {
      const base = trackTop();
      const most = document.documentElement.scrollHeight - window.innerHeight - base;
      aim.current = Math.max(0, Math.min(top, most));
      window.scrollTo({ top: base + aim.current, behavior: settings.current.reduced ? 'auto' : 'smooth' });
      report();
    },
    [trackTop, report],
  );

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(report);
    };
    const onEnd = () => {
      aim.current = null;
      report();
    };
    // The reader taking over: before the arrival this cancels it; after, it ends our smooth scroll's aim.
    const onTouch = () => {
      touched.current = true;
      aim.current = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector(MODAL_OPEN)) return;
      if (SCROLL_KEYS.has(e.key)) onTouch();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scrollend', onEnd);
    window.addEventListener('wheel', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scrollend', onEnd);
      window.removeEventListener('wheel', onTouch);
      window.removeEventListener('touchmove', onTouch);
      window.removeEventListener('keydown', onKey);
    };
  }, [report]);
  useEffect(
    () => () => {
      for (const t of timers.current) window.clearTimeout(t);
    },
    [],
  );

  // Declared before the placement below, so a new road is unlit and unarrived when it's placed.
  useLayoutEffect(() => {
    if (road.current === mode) return;
    road.current = mode;
    // Only a road picked after the first arrival skips change D's checks; `?order=` read on load
    // just names the road the first arrival goes to.
    picked.current = arrived.current;
    arrived.current = false;
    aim.current = null;
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
    setFlow(false);
    setBreathe(false);
  }, [mode]);

  useLayoutEffect(() => {
    const before = placed.current;
    placed.current = layout;
    if (!layout) {
      // Crossing to the sideways road, which fills the screen from the top of the page: leave the
      // page where that road is, not deep down where the reader was on this one.
      if (before && away) window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const base = trackTop();
    const viewH = window.innerHeight;
    const top = window.scrollY - base;
    // The light flows down the road and the current stop breathes: on the board's beat after an
    // arrival, at once otherwise.
    const light = (onBeat: boolean) => {
      if (settings.current.reduced || !onBeat) {
        setFlow(true);
        if (!settings.current.reduced) setBreathe(true);
        return;
      }
      timers.current.push(
        window.setTimeout(() => setFlow(true), FLOW_AFTER_MS),
        window.setTimeout(() => setBreathe(true), BREATHE_AFTER_MS),
      );
    };

    if (before?.mode === layout.mode) {
      // A smooth scroll under way follows its stop to the new layout; otherwise the page keeps the
      // stop at the middle of the screen where it was. At the very top, the top stays.
      if (aim.current !== null) scrollTo(anchoredTop(before, aim.current, viewH, layout));
      else if (top > 0) {
        const next = anchoredTop(before, top, viewH, layout);
        if (Math.abs(next - top) >= 1) window.scrollTo({ top: base + next, behavior: 'auto' });
      }
    } else {
      const from = anchor.current;
      const at = from?.road === 'desk' ? layout.stops.findIndex((s) => s.id === from.id) : -1;
      if (at >= 0) {
        window.scrollTo({ top: base + stopTop(layout, at, viewH / 2), behavior: 'auto' });
        arrived.current = true;
        picked.current = false;
        light(false);
      }
    }

    if (!arrived.current && resolved) {
      arrived.current = true;
      const skip =
        !picked.current && (touched.current || window.scrollY > SCROLLED_PX || window.location.hash !== '');
      picked.current = false;
      if (!skip) scrollTo(arrivalTop(layout, viewH));
      light(!skip);
    }
    report();
  }, [layout, away, resolved, trackTop, scrollTo, report, anchor]);

  return { flow, breathe, past, scrollTo };
}
