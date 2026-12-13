'use client';

import type { EngineEvent, Tilawa } from '@tilawa/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Verse } from '../qf/types.ts';
import { type AyahKey, ayahKey, type Passage, parseAyahKey } from './passage.ts';
import { type PractiseResult, practiseResult } from './practise-result.ts';
import { resumeAyah } from './range.ts';
import { initialReciteState, isRecitedWord, type ReciteSessionState, reduceReciteEvent } from './state.ts';
import { resolveStuckHint } from './stuck-hint.ts';
import type { WordPosition } from './types.ts';
import { useRecitationSession } from './use-recitation-session.ts';

/** How long a peeked word stays. */
const PEEK_MS = 2500;
/** After the last word: time for its sound to end, and for a reciter who goes back to say it again. */
const TAIL_MS = 1500;

interface OpenedPart {
  index: number;
  /** The passage's last word, from Tilawa. */
  end: WordPosition | null;
}

/**
 * Recites a passage part by part (one surah at a time, as Tilawa needs) with one combined result. The
 * microphone stays open between parts. `onDone` is called once the last word has been heard.
 */
export function usePractiseRun({ onDone }: { onDone(): void }) {
  const done = useRef(onDone);
  done.current = onDone;

  const passage = useRef<Passage>([]);
  const opened = useRef<OpenedPart[]>([]);
  /** Sessions up to this one belonged to a passage already left: what they still report is not this one's. */
  const leftBehind = useRef(0);
  const stateRef = useRef<ReciteSessionState>(initialReciteState());
  const finished = useRef<Set<AyahKey>>(new Set());
  const hesitated = useRef<Set<AyahKey>>(new Set());
  const wordCounts = useRef<Map<AyahKey, number>>(new Map());
  const tail = useRef(0);
  const peekTimer = useRef(0);

  const [session, setSession] = useState(stateRef.current);
  const [partIndex, setPartIndex] = useState(0);
  /** A copy for rendering; the ref is what events update. */
  const [finishedKeys, setFinishedKeys] = useState<ReadonlySet<AyahKey>>(new Set());
  const [peeked, setPeeked] = useState<WordPosition | null>(null);
  const [level, setLevel] = useState(0);
  const [hiding, setHiding] = useState(true);
  const [lastWordAt, setLastWordAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  /** Marks every ayah whose last word has now been heard. Words can arrive several at once. */
  const noteFinished = (at: WordPosition, atEnd: boolean) => {
    const next = new Set(finished.current);
    if (atEnd) next.add(ayahKey(at));
    for (const key of stateRef.current.recitedAyahs) {
      const ref = parseAyahKey(key);
      const last = wordCounts.current.get(key);
      if (ref && last && isRecitedWord(stateRef.current, { ...ref, word: last })) next.add(key);
    }
    if (next.size === finished.current.size) return;
    finished.current = next;
    setFinishedKeys(next);
  };

  const onEvent = (event: EngineEvent, take: number) => {
    if (take <= leftBehind.current) return;
    const next = reduceReciteEvent(stateRef.current, event, take);
    stateRef.current = next;
    setSession(next);
    if (event.type !== 'position' || event.state !== 'locked') return;
    const word = event.observed[0]?.word;
    const part = opened.current[take - 1];
    const range = part && passage.current[part.index];
    if (!word || !part || !range) return;
    setLastWordAt(Date.now());

    const { end } = part;
    const atEnd = end !== null && word.surah === end.surah && word.ayah === end.ayah && word.word >= end.word;
    noteFinished(word, atEnd);

    // Only the newest part can move things on. A jump straight to the end, with the ayah before it unheard,
    // is the listener finding its place, not the reciter finishing.
    if (take !== opened.current.length) return;
    window.clearTimeout(tail.current);
    const before = ayahKey({ surah: range.surah, ayah: range.toAyah - 1 });
    const arrived = atEnd && (range.fromAyah === range.toAyah || next.recitedAyahs.has(before));
    if (!arrived) return;
    if (part.index + 1 < passage.current.length) advance();
    else tail.current = window.setTimeout(() => done.current(), TAIL_MS);
  };

  const { recitation, phase, error, elapsedSeconds } = useRecitationSession({ onEvent, onLevel: setLevel });

  const openPart = (index: number) => (tilawa: Tilawa) => {
    const part = passage.current[index];
    if (!part) throw new RangeError(`No part ${index}`);
    const opening = tilawa.startMemorization(
      {
        surah: part.surah,
        // A session that had to be reopened picks up at the furthest ayah begun.
        fromAyah: resumeAyah(part, stateRef.current.recitedAyahs),
        toAyah: part.toAyah,
      },
      { confirm: { after: 'next-word' } },
    );
    opened.current.push({ index, end: opening.passage?.to ?? null });
    return opening;
  };

  function advance() {
    const index = (opened.current.at(-1)?.index ?? 0) + 1;
    if (index >= passage.current.length) return;
    setPartIndex(index);
    setPeeked(null);
    void recitation.next(openPart(index));
  }

  const load = (next: Passage) => {
    window.clearTimeout(tail.current);
    passage.current = next;
    stateRef.current = initialReciteState();
    finished.current = new Set();
    hesitated.current = new Set();
    setSession(stateRef.current);
    setFinishedKeys(finished.current);
    setPartIndex(0);
    setPeeked(null);
    setLastWordAt(null);
  };

  /** Call synchronously in the tap: the microphone is asked for before anything else (D-125). */
  const begin = (next: Passage) => {
    const started = recitation.start(openPart(0));
    opened.current = [];
    leftBehind.current = 0;
    load(next);
    void started;
  };

  /** Moves straight on to another passage in the same recitation, keeping its clock and microphone. */
  const proceed = (next: Passage) => {
    leftBehind.current = opened.current.length;
    load(next);
    void recitation.next(openPart(0));
  };

  const stop = async (): Promise<PractiseResult> => {
    window.clearTimeout(tail.current);
    const elapsedSeconds = recitation.elapsedMs() / 1000;
    await recitation.stop();
    return result(elapsedSeconds);
  };

  const result = (elapsedSeconds: number): PractiseResult => {
    const slips = new Map<AyahKey, string[]>();
    for (const slip of stateRef.current.slipsByWord.values()) {
      const key = ayahKey(slip.location);
      slips.set(key, [...(slips.get(key) ?? []), slip.errorClass]);
    }
    return practiseResult({
      passage: passage.current,
      finished: finished.current,
      hesitated: hesitated.current,
      slips,
      heard: stateRef.current.recitedAyahs.size > 0,
      elapsedSeconds,
    });
  };

  const peek = (word: WordPosition) => {
    hesitated.current.add(ayahKey(word));
    setPeeked(word);
    window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setPeeked(null), PEEK_MS);
  };

  /** The ayahs' word counts, from QF, so an ayah is known to be finished at its last word. */
  const learnWordCounts = useCallback((verses: readonly Verse[]) => {
    for (const verse of verses) wordCounts.current.set(verse.key as AyahKey, verse.words.length);
  }, []);

  const resume = () => {
    void recitation.resume();
    setLastWordAt((at) => (at === null ? null : Date.now()));
  };

  useEffect(() => {
    if (phase !== 'listening') return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [phase]);

  const expected = session.expectedWord;
  const owed = expected && !isRecitedWord(session, expected) ? expected : null;
  const stuck = resolveStuckHint({
    hiding,
    listening: phase === 'listening',
    lastWordAt,
    now,
    expected: owed,
  });
  const stuckAyah = stuck ? ayahKey(stuck) : null;
  useEffect(() => {
    if (stuckAyah) hesitated.current.add(stuckAyah);
  }, [stuckAyah]);

  useEffect(
    () => () => {
      window.clearTimeout(tail.current);
      window.clearTimeout(peekTimer.current);
    },
    [],
  );

  return {
    phase,
    error,
    elapsedSeconds,
    level,
    session,
    partIndex,
    finished: finishedKeys,
    hint: peeked ?? stuck,
    begin,
    proceed,
    advance,
    stop,
    result,
    peek,
    resume,
    pause: () => recitation.pause(),
    abandon: () => recitation.abandon(),
    learnWordCounts,
    setHiding,
  };
}

export type PractiseRun = ReturnType<typeof usePractiseRun>;
