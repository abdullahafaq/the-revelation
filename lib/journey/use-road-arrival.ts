'use client';

import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RoadLayout } from './layout-types.ts';
import { anchoredX, arrivalX, clampScroll, stopX } from './scroll.ts';
import type { RoadMotion } from './use-road-motion.ts';
import { watchStops } from './watch-stops.ts';

// The board's arrival: the road glides in from 1.1 views back over 1150 ms; the light starts to
// flow 180 ms in, and the current stop starts to breathe at 1450 ms.
const ARRIVE_MS = 1150;
const ARRIVE_LEAD = 1.1;
export const FLOW_AFTER_MS = 180;
export const BREATHE_AFTER_MS = 1450;

/** The layout the road is drawn with; `resolved` once it's laid out for the reader's progress. */
export interface RoadPlaced {
  layout: RoadLayout;
  resolved: boolean;
}

/**
 * The stop the reader is at, kept by whichever road shows: the stop on the focus line (desktop) or
 * nearest the middle of the screen (mobile). Crossing 768 px, the other road opens at it.
 */
export interface RoadAnchor {
  id: number;
  road: 'desk' | 'mobile';
}

interface Options {
  layout: RoadLayout | null;
  /** The reader's progress is known. */
  resolved: boolean;
  motion: RoadMotion;
  /** Kept current here, for everything that reads the road between renders. */
  placed: RefObject<RoadPlaced | null>;
  /** The road's track (holding the stops) and the viewport they fade into. */
  trackRef: RefObject<HTMLElement | null>;
  viewportRef: RefObject<HTMLElement | null>;
  /** Where the reader was on the mobile road, when the page crosses to desktop. */
  anchor: RefObject<RoadAnchor | null>;
  reduced: boolean;
}

/**
 * Places the road on each layout. The first layout that knows the reader's place arrives there
 * (board `arrive`): the road glides in, the stops fade in as they enter, the light flows down the
 * road and the current stop breathes. Under reduced motion it's simply there, lit. Later layouts
 * keep the stop in view where it was, mid-glide too, and a road coming from the mobile one opens
 * at the reader's stop there (approval change C). A layout of the other road (Revelation | Mushaf)
 * arrives again, as the first one did.
 */
export function useRoadArrival({
  layout,
  resolved,
  motion,
  placed,
  trackRef,
  viewportRef,
  anchor,
  reduced,
}: Options) {
  const [flow, setFlow] = useState(false);
  const [breathe, setBreathe] = useState(false);
  const [arrived, setArrived] = useState(false);
  const reducedRef = useRef(reduced);
  // A layout effect, so it's current before the arrival below reads it in the same commit.
  useLayoutEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);
  const cleanup = useRef<(() => void)[]>([]);
  const stopArriving = useCallback(() => {
    for (const done of cleanup.current) done();
    cleanup.current = [];
  }, []);
  useEffect(() => stopArriving, [stopArriving]);

  useLayoutEffect(() => {
    if (!layout) {
      // The road's nodes go with it, so whatever was arriving on them stops too.
      stopArriving();
      placed.current = null;
      return;
    }
    const before = placed.current;
    const sameRoad = before?.layout.mode === layout.mode;
    // The other road was picked: it arrives afresh, as on the board (`_fresh`), dark until it does.
    // A glide still arriving on the old road ends first, while that road is still the one placed.
    if (before && !sameRoad) {
      stopArriving();
      motion.jump(motion.x());
      setFlow(false);
      setBreathe(false);
      setArrived(false);
    }
    placed.current = { layout, resolved };
    if (before && sameRoad && (before.resolved || !resolved)) {
      motion.remap((x) => anchoredX(before.layout, x, layout));
      return;
    }
    if (!resolved) {
      motion.jump(0);
      return;
    }
    const from = anchor.current;
    const at = from?.road === 'mobile' ? layout.stops.findIndex((s) => s.id === from.id) : -1;
    if (at >= 0) {
      motion.jump(stopX(layout, at));
      setFlow(true);
      setArrived(true);
      if (!reducedRef.current) setBreathe(true);
      return;
    }
    const to = arrivalX(layout);
    if (reducedRef.current) {
      motion.jump(to);
      setFlow(true);
      setArrived(true);
      return;
    }
    motion.jump(clampScroll(to - layout.viewW * ARRIVE_LEAD, layout));
    const track = trackRef.current;
    const view = viewportRef.current;
    if (track && view)
      cleanup.current.push(watchStops(track.querySelectorAll<HTMLElement>('[data-stop]'), view));
    motion.glide(to, ARRIVE_MS, () => setArrived(true));
    const flowing = window.setTimeout(() => setFlow(true), FLOW_AFTER_MS);
    const breathing = window.setTimeout(() => setBreathe(true), BREATHE_AFTER_MS);
    cleanup.current.push(
      () => window.clearTimeout(flowing),
      () => window.clearTimeout(breathing),
    );
  }, [layout, resolved, motion, placed, trackRef, viewportRef, anchor, stopArriving]);

  return { flow, breathe, arrived };
}
