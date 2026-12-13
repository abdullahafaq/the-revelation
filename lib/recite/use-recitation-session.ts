'use client';

import type { EngineEvent } from '@tilawa/core';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useWakeLock } from '../reader/use-wake-lock.ts';
import {
  cancelListenerLoad,
  checkListenerSaved,
  getListenerSnapshot,
  getServerListenerSnapshot,
  loadListener,
  subscribeListener,
} from './listener.ts';
import { openMicrophone, prepareMicrophone } from './microphone.ts';
import { Recitation } from './recitation.ts';
import type { ReciteErrorKind } from './types.ts';

function blocked(): ReciteErrorKind | null {
  if (!window.isSecureContext) return 'insecure-context';
  if (typeof WebAssembly === 'undefined' || typeof AudioContext === 'undefined') return 'unsupported';
  return null;
}

/** The shared listener's state, for the download notice and its progress. */
export function useListener() {
  useEffect(() => {
    void checkListenerSaved();
  }, []);
  return useSyncExternalStore(subscribeListener, getListenerSnapshot, getServerListenerSnapshot);
}

/**
 * One page's recitation. Hiding the tab pauses it (the microphone never runs unseen); leaving the page ends
 * it. Neither touches the shared listener or its download.
 */
export function useRecitationSession(handlers: {
  onEvent(event: EngineEvent, take: number): void;
  onLevel?(level: number): void;
}) {
  const latest = useRef(handlers);
  latest.current = handlers;

  const [recitation] = useState(
    () =>
      new Recitation(
        {
          loadListener,
          cancelLoad: cancelListenerLoad,
          prepareMicrophone,
          openMicrophone,
          blocked,
          now: () => performance.now(),
        },
        {
          onEvent: (event, take) => latest.current.onEvent(event, take),
          onLevel: (level) => latest.current.onLevel?.(level),
        },
      ),
  );
  const { phase, error } = useSyncExternalStore(
    recitation.subscribe,
    recitation.getSnapshot,
    recitation.getSnapshot,
  );

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') recitation.pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      recitation.abandon();
    };
  }, [recitation]);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  useEffect(() => {
    const tick = () => setElapsedSeconds(Math.floor(recitation.elapsedMs() / 1000));
    tick();
    if (phase !== 'listening') return;
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [phase, recitation]);

  useWakeLock(phase === 'listening');

  return { recitation, phase, error, elapsedSeconds };
}
