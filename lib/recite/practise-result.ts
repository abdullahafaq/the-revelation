import { type AyahKey, ayahKey, ayahsOf, type Passage } from './passage.ts';

/** `open`: begun or not, but never finished, so it counts neither for nor against the reciter. */
type AyahOutcome = 'clean' | 'hesitated' | 'slip' | 'open';

interface AyahResult {
  key: AyahKey;
  surah: number;
  ayah: number;
  outcome: AyahOutcome;
  /** Tilawa's error class for a slip, for its plain-English reason. */
  errorClass: string | null;
}

export interface PractiseResult {
  passage: Passage;
  ayahs: readonly AyahResult[];
  clean: number;
  hesitated: number;
  slips: readonly AyahResult[];
  /** Finished ayahs, whatever their outcome. */
  finished: number;
  elapsedSeconds: number;
}

interface PractiseResultInput {
  passage: Passage;
  /** Ayahs any word of which was heard. */
  recited: ReadonlySet<AyahKey>;
  /** Ayahs whose last word was heard. */
  completed: ReadonlySet<AyahKey>;
  /** Ayahs where a word was peeked at or the hint appeared. */
  hesitated: ReadonlySet<AyahKey>;
  /** Ayahs with a confirmed slip that was never put right, and what it was. */
  slips: ReadonlyMap<AyahKey, string>;
  elapsedSeconds: number;
}

/** Ayahs finished: the last word was heard, or the reciter went on past them in the same stretch. */
export function finishedAyahs(
  passage: Passage,
  recited: ReadonlySet<AyahKey>,
  completed: ReadonlySet<AyahKey>,
): Set<AyahKey> {
  const finished = new Set<AyahKey>();
  for (const part of passage) {
    let movedOn = false;
    for (let ayah = part.toAyah; ayah >= part.fromAyah; ayah--) {
      const key = ayahKey({ surah: part.surah, ayah });
      if (completed.has(key) || (movedOn && recited.has(key))) finished.add(key);
      if (recited.has(key)) movedOn = true;
    }
  }
  return finished;
}

/** What one practice came to. Every ayah has one outcome; a slip outweighs a hesitation. */
export function practiseResult({
  passage,
  recited,
  completed,
  hesitated,
  slips,
  elapsedSeconds,
}: PractiseResultInput): PractiseResult {
  const finished = finishedAyahs(passage, recited, completed);
  const ayahs = ayahsOf(passage).map((ref): AyahResult => {
    const key = ayahKey(ref);
    const errorClass = slips.get(key) ?? null;
    const outcome =
      errorClass !== null ? 'slip' : !finished.has(key) ? 'open' : hesitated.has(key) ? 'hesitated' : 'clean';
    return { key, ...ref, outcome, errorClass };
  });
  const count = (outcome: AyahOutcome) => ayahs.filter((a) => a.outcome === outcome).length;
  return {
    passage,
    ayahs,
    clean: count('clean'),
    hesitated: count('hesitated'),
    slips: ayahs.filter((a) => a.outcome === 'slip'),
    finished: finished.size,
    elapsedSeconds: Math.round(elapsedSeconds),
  };
}

/** One practice split by surah, as the on-device log keeps it. Surahs never begun are left out. */
export function resultBySurah(
  result: PractiseResult,
): { surah: number; clean: boolean; slipKeys: AyahKey[]; cleanKeys: AyahKey[] }[] {
  const surahs = [...new Set(result.passage.map((part) => part.surah))];
  return surahs.flatMap((surah) => {
    const own = result.ayahs.filter((a) => a.surah === surah && a.outcome !== 'open');
    if (own.length === 0) return [];
    const slipKeys = own.filter((a) => a.outcome === 'slip').map((a) => a.key);
    const cleanKeys = own.filter((a) => a.outcome === 'clean').map((a) => a.key);
    return [{ surah, clean: slipKeys.length === 0, slipKeys, cleanKeys }];
  });
}
