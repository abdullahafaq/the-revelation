'use client';

import { useCallback, useEffect, useState } from 'react';
import type { JourneyMode } from '@/lib/journey/layout-types';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { Note } from '@/lib/progress/types';
import { loadPart, type Part } from './load-part';

/** This device's records: read surahs, juz marked read and road order stay here even signed in (D-057). */
interface DeviceReads {
  readSurahs: Record<number, string>;
  readJuz: Record<number, string>;
  roadOrder: JourneyMode;
}

/**
 * What the Overview shows, from the current store (this device's, or Quran ID's once signed in).
 * The notes are read apart: signed in they come from Quran ID, and a failure there should cost
 * only the cards that show them, not the road and stats read from this device.
 */
export function useOverviewProgress(): {
  reads: Part<DeviceReads>;
  notes: Part<Note[]>;
  retry: () => void;
  retryNotes: () => void;
  setRoadOrder: (roadOrder: JourneyMode) => void;
} {
  const store = useProgress();
  const [reads, setReads] = useState<Part<DeviceReads>>({ status: 'loading' });
  const [notes, setNotes] = useState<Part<Note[]>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [notesAttempt, setNotesAttempt] = useState(0);

  // A new store or a retry starts again from loading; the attempts are read only to re-run the effects.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the dependency is the trigger.
  useEffect(
    () =>
      loadPart(
        () =>
          Promise.all([store.getReadSurahs(), store.getReadJuz(), store.getPrefs()]).then(
            ([readSurahs, readJuz, prefs]) => ({
              readSurahs,
              readJuz,
              roadOrder: prefs.roadOrder,
            }),
          ),
        setReads,
      ),
    [store, attempt],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: the dependency is the trigger.
  useEffect(() => loadPart(() => store.getAllNotes(), setNotes), [store, attempt, notesAttempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const retryNotes = useCallback(() => setNotesAttempt((n) => n + 1), []);
  const setRoadOrder = useCallback(
    (roadOrder: JourneyMode) => {
      setReads((now) =>
        now.status === 'ready' ? { status: 'ready', value: { ...now.value, roadOrder } } : now,
      );
      void store.setPrefs({ roadOrder }).catch(() => undefined);
    },
    [store],
  );
  return { reads, notes, retry, retryNotes, setRoadOrder };
}
