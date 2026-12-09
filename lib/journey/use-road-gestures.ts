'use client';

import {
  type PointerEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useEffect,
  useRef,
} from 'react';
import { MODAL_OPEN } from '../ui/modal.ts';
import type { RoadLayout } from './layout-types.ts';
import { normalizeWheel, releaseVelocity } from './physics.ts';
import { canScroll, dragX, wheelTarget } from './road-input.ts';
import type { RoadMotion } from './use-road-motion.ts';

// A press becomes a drag past this many px (the board's threshold).
const DRAG_START_PX = 5;
// Only the last 100 ms of moves count towards the release velocity.
const SAMPLE_MS = 100;
// The click that ends a drag is swallowed within this time.
const SUPPRESS_MS = 60;

// Marks an element whose own scrolling the wheel should keep (the chapter list).
const OWN_SCROLL = 'data-journey-scroll';

interface Drag {
  id: number;
  x0: number;
  start: number;
  moved: boolean;
  samples: { t: number; x: number }[];
}

interface Options {
  stageRef: RefObject<HTMLElement | null>;
  motion: RoadMotion;
  /** The placed desktop layout, or null (mobile, or not measured yet). */
  layout: () => RoadLayout | null;
}

/**
 * The wheel and drag on the sideways road. The wheel listens on the whole stage (it isn't passive,
 * so it can keep the page still); the drag handlers go on the road's viewport.
 */
export function useRoadGestures({ stageRef, motion, layout }: Options) {
  const layoutRef = useRef(layout);
  useEffect(() => {
    layoutRef.current = layout;
  });
  const drag = useRef<Drag | null>(null);
  const suppress = useRef(false);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      const lay = layoutRef.current();
      if (!lay) return;
      const t = e.target instanceof Element ? e.target : null;
      // A modal over the page owns the wheel; the stop card is not modal, so it moves the road.
      if (t?.closest(MODAL_OPEN)) return;
      const delta = normalizeWheel(e, lay.viewW);
      if (!delta) return;
      const own = t?.closest(`[${OWN_SCROLL}]`);
      if (own && Math.abs(e.deltaY) >= Math.abs(e.deltaX) && canScroll(own, e.deltaY)) return;
      const to = wheelTarget({
        aim: motion.target(),
        delta,
        horizontal: Math.abs(e.deltaX) > Math.abs(e.deltaY),
        maxX: lay.maxX,
        pageScrolled: stage.getBoundingClientRect().top < -1,
      });
      if (to === null) return;
      e.preventDefault();
      motion.follow(to);
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [stageRef, motion]);

  const end = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.moved) return;
    delete e.currentTarget.dataset.dragging;
    suppress.current = true;
    window.setTimeout(() => {
      suppress.current = false;
    }, SUPPRESS_MS);
    // The samples are pointer x; the road moves the other way.
    motion.release(-releaseVelocity(d.samples, performance.now()));
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      const lay = layoutRef.current();
      if (!lay || e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest('[data-card]')) return;
      // Pressing the road catches it, wherever it was going.
      motion.hold(motion.x());
      drag.current = {
        id: e.pointerId,
        x0: e.clientX,
        start: motion.x(),
        moved: false,
        samples: [{ t: performance.now(), x: e.clientX }],
      };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      const lay = layoutRef.current();
      if (!d || !lay || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x0;
      if (!d.moved) {
        if (Math.abs(dx) <= DRAG_START_PX) return;
        d.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.dataset.dragging = '';
      }
      const now = performance.now();
      d.samples = [...d.samples.filter((s) => now - s.t <= SAMPLE_MS), { t: now, x: e.clientX }];
      motion.hold(dragX(d.start, dx, lay.maxX, lay.viewW));
    },
    onPointerUp: end,
    onPointerCancel: end,
    onClickCapture(e: ReactMouseEvent<HTMLElement>) {
      if (!suppress.current) return;
      suppress.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
