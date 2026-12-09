'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { coastAt, followStep, glideAt, projectMomentum } from './physics.ts';

// The board eases out a glide longer than this (the arrival) and eases in-out a shorter one.
const LONG_GLIDE_MS = 900;
// A fling has landed once it's this close to its end.
const COAST_SNAP_PX = 0.4;

type Move =
  | { kind: 'glide'; from: number; to: number; t0: number; ms: number; done: (() => void) | undefined }
  | { kind: 'coast'; from: number; to: number; t0: number }
  | { kind: 'follow'; to: number; last: number };

/** The road's sideways position and how it moves; every frame goes through `apply`, never React state. */
export interface RoadMotion {
  /** Where the road is now. */
  x(): number;
  /** Where it will come to rest. */
  aim(): number;
  /** What a wheel or key step adds to: the follow target while following, else where the road is. */
  target(): number;
  jump(x: number): void;
  /** Glide over `ms` (the board's glide); under reduced motion it jumps. `done` runs when it lands. */
  glide(to: number, ms: number, done?: () => void): void;
  /** Ease towards `to`, closing a share of the gap each frame (wheel, keys); reduced motion jumps. */
  follow(to: number): void;
  /** Put the road under the pointer, unclamped, stopping any motion. */
  hold(x: number): void;
  /** Let go at `velocity` (px/ms, road direction): coast to the projected point, or spring back in. */
  release(velocity: number): void;
  /** Carry the position and any motion through a re-layout. */
  remap(map: (x: number) => number): void;
}

interface RoadMotionOptions {
  /** The road's end; positions are kept in [0, maxX]. */
  maxX: () => number;
  /** Draws the road at `x`; `aim` is where it's heading. */
  apply: (x: number, aim: number) => void;
  reduced: boolean;
}

export function useRoadMotion({ maxX, apply, reduced }: RoadMotionOptions): RoadMotion {
  const opts = useRef({ maxX, apply, reduced });
  useLayoutEffect(() => {
    opts.current = { maxX, apply, reduced };
  });

  const motion = useMemo(() => {
    let pos = 0;
    let move: Move | null = null;
    let frame = 0;
    const clamp = (x: number) => Math.max(0, Math.min(opts.current.maxX(), x));
    const aim = () => (move ? move.to : pos);
    const draw = () => opts.current.apply(pos, aim());

    const tick = () => {
      frame = 0;
      const now = performance.now();
      const m = move;
      if (!m) return;
      if (m.kind === 'glide') {
        const t = (now - m.t0) / m.ms;
        pos = glideAt(m.from, m.to, t, m.ms > LONG_GLIDE_MS);
        if (t >= 1) move = null;
      } else if (m.kind === 'coast') {
        pos = coastAt(m.from, m.to, Math.max(0, now - m.t0));
        if (Math.abs(m.to - pos) <= COAST_SNAP_PX) {
          pos = m.to;
          move = null;
        }
      } else {
        pos = followStep(pos, m.to, Math.max(0, now - m.last));
        m.last = now;
        if (pos === m.to) move = null;
      }
      draw();
      if (move) frame = requestAnimationFrame(tick);
      else if (m.kind === 'glide') m.done?.();
    };
    // A glide that's cut short still ends: whoever waits for it (the arrival) hears so.
    const interrupt = () => {
      const m = move;
      move = null;
      if (m?.kind === 'glide') m.done?.();
    };
    // Drawn at once, so the chrome hears where the road is heading before it moves: the arrival
    // jumps back and glides in within one commit, and only its end's paintings may be requested.
    const start = (m: Move) => {
      interrupt();
      move = m;
      draw();
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      interrupt();
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const api: RoadMotion & { dispose: () => void } = {
      x: () => pos,
      aim,
      target: () => (move?.kind === 'follow' ? move.to : pos),
      jump(x) {
        stop();
        pos = clamp(x);
        draw();
      },
      glide(to, ms, done) {
        if (opts.current.reduced) {
          api.jump(to);
          done?.();
          return;
        }
        start({ kind: 'glide', from: pos, to: clamp(to), t0: performance.now(), ms, done });
      },
      follow(to) {
        if (opts.current.reduced) return api.jump(to);
        if (move?.kind === 'follow') move.to = clamp(to);
        else start({ kind: 'follow', to: clamp(to), last: performance.now() });
      },
      hold(x) {
        stop();
        pos = x;
        draw();
      },
      release(velocity) {
        const home = clamp(pos);
        if (home !== pos) return api.follow(home);
        if (!velocity || opts.current.reduced) return;
        start({ kind: 'coast', from: pos, to: clamp(projectMomentum(pos, velocity)), t0: performance.now() });
      },
      remap(map) {
        pos = map(pos);
        if (move?.kind === 'follow') move.to = map(move.to);
        else if (move) move = { ...move, from: map(move.from), to: map(move.to) };
        draw();
      },
      dispose: stop,
    };
    return api;
  }, []);

  useEffect(() => motion.dispose, [motion]);
  return motion;
}
