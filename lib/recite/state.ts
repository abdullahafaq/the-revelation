import type { CheckerEvent, EngineEvent, PositionEvent, TrackerState } from '@tilawa/core';
import type { ConfirmedSlip, Hypothesis, WordPosition } from './types.ts';

export type WordKey = `${number}:${number}:${number}`;

export function wordKey(pos: WordPosition): WordKey {
  return `${pos.surah}:${pos.ayah}:${pos.word}`;
}

export interface ReciteSessionState {
  trackerState: TrackerState;
  activeWord: WordPosition | null;
  expectedWord: WordPosition | null;
  hypotheses: Hypothesis[];
  /** Words cleared as recited in Practise mode. */
  clearedWords: ReadonlySet<WordKey>;
  /**
   * Stretches the tracker heard, from where each take began (its span may start ayahs back) to the
   * latest word. Recognition locks a few seconds in, so this is what reveals the words said before it.
   */
  recitedRuns: readonly RecitedRun[];
  /** Currently active confirmed slips, keyed by CheckerEvent.id. */
  activeSlips: ReadonlyMap<string, ConfirmedSlip>;
  /** Unresolved confirmed slips indexed by wordKey for fast rendering. */
  slipsByWord: ReadonlyMap<WordKey, ConfirmedSlip>;
  /** All ayahs that had a confirmed slip that was never resolved. */
  unresolvedSlipAyahs: ReadonlySet<number>;
  /** All ayahs where a locked position was observed. */
  recitedAyahs: ReadonlySet<number>;
  /** Latest confirmed skipped passage ayah, if any. */
  skippedAyah: number | null;
  /** Latest event timeMs from Tilawa's audio clock. */
  lastPositionTimeMs: number | null;
}

export interface RecitedRun {
  start: WordPosition;
  end: WordPosition;
}

function compareWords(a: WordPosition, b: WordPosition): number {
  return a.surah - b.surah || a.ayah - b.ayah || a.word - b.word;
}

/** Whether a word was recited: cleared one by one, or inside a stretch the tracker heard. */
export function isRecitedWord(
  state: Pick<ReciteSessionState, 'clearedWords' | 'recitedRuns'>,
  pos: WordPosition,
): boolean {
  if (state.clearedWords.has(wordKey(pos))) return true;
  return state.recitedRuns.some(
    (run) => compareWords(run.start, pos) <= 0 && compareWords(pos, run.end) <= 0,
  );
}

/**
 * The runs after a locked event: the same take (same start) grows in place; a take whose start moved
 * (the tracker withdrew words) replaces the last run; anything else starts a new run.
 */
function nextRuns(runs: readonly RecitedRun[], run: RecitedRun, withdrew: boolean): RecitedRun[] {
  const last = runs.at(-1);
  if (last && (withdrew || compareWords(last.start, run.start) === 0)) return [...runs.slice(0, -1), run];
  return [...runs, run];
}

export function initialReciteState(): ReciteSessionState {
  return {
    trackerState: 'acquiring',
    activeWord: null,
    expectedWord: null,
    hypotheses: [],
    clearedWords: new Set(),
    recitedRuns: [],
    activeSlips: new Map(),
    slipsByWord: new Map(),
    unresolvedSlipAyahs: new Set(),
    recitedAyahs: new Set(),
    skippedAyah: null,
    lastPositionTimeMs: null,
  };
}

function dedupeHypotheses(event: PositionEvent): Hypothesis[] {
  const raw = event.hypotheses ?? event.observed;
  const seen = new Set<string>();
  const out: Hypothesis[] = [];
  for (const cand of raw) {
    const k = `${cand.word.surah}:${cand.word.ayah}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({
      surah: cand.word.surah,
      ayah: cand.word.ayah,
      word: cand.word.word,
      confidence: cand.confidence,
    });
  }
  return out;
}

function rebuildSlipsDerived(activeSlips: ReadonlyMap<string, ConfirmedSlip>): {
  slipsByWord: Map<WordKey, ConfirmedSlip>;
  unresolvedSlipAyahs: Set<number>;
  skippedAyah: number | null;
} {
  const slipsByWord = new Map<WordKey, ConfirmedSlip>();
  const unresolvedSlipAyahs = new Set<number>();
  let skippedAyah: number | null = null;
  for (const slip of activeSlips.values()) {
    slipsByWord.set(wordKey(slip.location), slip);
    unresolvedSlipAyahs.add(slip.location.ayah);
    if (slip.errorClass === 'skipped_passage') {
      skippedAyah = slip.location.ayah;
    }
  }
  return { slipsByWord, unresolvedSlipAyahs, skippedAyah };
}

function applyPosition(state: ReciteSessionState, event: PositionEvent): ReciteSessionState {
  const top = event.observed[0]?.word ?? null;
  const nextCleared = new Set(state.clearedWords);
  const nextRecited = new Set(state.recitedAyahs);

  if (event.withdrawn && event.withdrawn.length > 0) {
    for (const w of event.withdrawn) {
      nextCleared.delete(wordKey(w));
    }
  }

  if (event.state === 'locked' && top) {
    nextCleared.add(wordKey(top));
    nextRecited.add(top.ayah);
    // Clear words within the same ayah up to the observed word so fast recitation doesn't leave gaps.
    const span = event.observed[0]?.span;
    if (span && span.start.surah === top.surah && span.start.ayah === top.ayah) {
      for (let w = span.start.word; w <= top.word; w++) {
        nextCleared.add(wordKey({ surah: top.surah, ayah: top.ayah, word: w }));
      }
    }
  }

  const heard = event.state === 'locked' ? event.observed[0]?.span : undefined;
  const withdrew = (event.withdrawn?.length ?? 0) > 0;
  const recitedRuns =
    top && heard && compareWords(heard.start, top) <= 0
      ? nextRuns(state.recitedRuns, { start: heard.start, end: top }, withdrew)
      : state.recitedRuns;

  return {
    ...state,
    recitedRuns,
    trackerState: event.state,
    activeWord: event.state === 'locked' && top ? top : state.activeWord,
    expectedWord: event.expected ?? state.expectedWord,
    hypotheses: event.state === 'ambiguous' ? dedupeHypotheses(event) : [],
    clearedWords: nextCleared,
    recitedAyahs: nextRecited,
    lastPositionTimeMs: event.timeMs,
  };
}

function applyChecker(state: ReciteSessionState, event: CheckerEvent): ReciteSessionState {
  // Never mark suspected or uncertain; mark only on confirmed, clear on resolved.
  if (event.state === 'confirmed') {
    const nextSlips = new Map(state.activeSlips);
    nextSlips.set(event.id, {
      id: event.id,
      errorClass: event.errorClass,
      location: event.location,
    });
    const derived = rebuildSlipsDerived(nextSlips);
    return {
      ...state,
      activeSlips: nextSlips,
      ...derived,
    };
  }

  if (event.state === 'resolved') {
    if (!state.activeSlips.has(event.id)) return state;
    const nextSlips = new Map(state.activeSlips);
    nextSlips.delete(event.id);
    const derived = rebuildSlipsDerived(nextSlips);
    return {
      ...state,
      activeSlips: nextSlips,
      ...derived,
    };
  }

  return state;
}

export function reduceReciteEvent(state: ReciteSessionState, event: EngineEvent): ReciteSessionState {
  if (event.type === 'position') return applyPosition(state, event);
  if (event.type === 'checker') return applyChecker(state, event);
  return state;
}

export type HighlightTarget = { kind: 'none' } | { kind: 'verse' } | { kind: 'word'; position: number };

/**
 * Resolves a Tilawa 1-based word index against QF's word count for the same verse.
 * Where counts differ (or index is out of range), falls back to highlighting the whole verse.
 */
export function resolveHighlight(
  qfWordCount: number,
  targetWord: number | null,
  tilawaWordCount?: number,
): HighlightTarget {
  if (targetWord === null) return { kind: 'none' };
  if (qfWordCount <= 0) return { kind: 'verse' };
  if (tilawaWordCount !== undefined && tilawaWordCount !== qfWordCount) {
    return { kind: 'verse' };
  }
  if (targetWord < 1 || targetWord > qfWordCount) {
    return { kind: 'verse' };
  }
  return { kind: 'word', position: targetWord };
}
