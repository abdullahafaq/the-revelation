import { type AyahKey, ayahKey, ayahsOf, type Passage } from './passage.ts';

/** `open`: begun or not, but never finished, so it counts neither for nor against the reciter. */
type AyahOutcome = 'clean' | 'hesitated' | 'slip' | 'open';

export interface AyahResult {
  key: AyahKey;
  surah: number;
  ayah: number;
  outcome: AyahOutcome;
  /** Tilawa's error class for each word that slipped, for the plain-English reason. */
  errors: readonly string[];
}

export interface PractiseResult {
  passage: Passage;
  ayahs: readonly AyahResult[];
  clean: number;
  hesitated: number;
  slips: readonly AyahResult[];
  /** Whether any of the passage was heard at all. */
  heard: boolean;
  /** Finished ayahs, whatever their outcome. */
  finished: number;
  elapsedSeconds: number;
}

interface PractiseResultInput {
  passage: Passage;
  /** Ayahs whose last word was heard. Going on past an ayah doesn't finish it: it may have been skipped. */
  finished: ReadonlySet<AyahKey>;
  /** Ayahs where a word was peeked at or the hint appeared. */
  hesitated: ReadonlySet<AyahKey>;
  /** Ayahs with confirmed slips that were never put right, and what each was. */
  slips: ReadonlyMap<AyahKey, readonly string[]>;
  /** Whether the listener ever found its place in the passage. */
  heard: boolean;
  elapsedSeconds: number;
}

/** What one practice came to. Every ayah has one outcome; a slip outweighs a hesitation. */
export function practiseResult({
  passage,
  finished,
  hesitated,
  slips,
  heard,
  elapsedSeconds,
}: PractiseResultInput): PractiseResult {
  const ayahs = ayahsOf(passage).map((ref): AyahResult => {
    const key = ayahKey(ref);
    const errors = slips.get(key) ?? [];
    const outcome =
      errors.length > 0 ? 'slip' : !finished.has(key) ? 'open' : hesitated.has(key) ? 'hesitated' : 'clean';
    return { key, ...ref, outcome, errors };
  });
  const count = (outcome: AyahOutcome) => ayahs.filter((a) => a.outcome === outcome).length;
  return {
    passage,
    ayahs,
    clean: count('clean'),
    hesitated: count('hesitated'),
    slips: ayahs.filter((a) => a.outcome === 'slip'),
    heard,
    finished: ayahs.filter((a) => finished.has(a.key)).length,
    elapsedSeconds: Math.round(elapsedSeconds),
  };
}

interface SurahRun {
  surah: number;
  clean: boolean;
  slipKeys: AyahKey[];
  detail: {
    clean: AyahKey[];
    paused: AyahKey[];
    slipped: Record<string, { words: number; skipped: boolean }>;
  };
}

export const isSkipped = (ayah: AyahResult): boolean => ayah.errors.includes('skipped_passage');

/** One practice split by surah, as the on-device log keeps it. Surahs never begun are left out. */
export function resultBySurah(result: PractiseResult): SurahRun[] {
  const surahs = [...new Set(result.passage.map((part) => part.surah))];
  return surahs.flatMap((surah) => {
    const own = result.ayahs.filter((a) => a.surah === surah && a.outcome !== 'open');
    if (own.length === 0) return [];
    const of = (outcome: AyahOutcome) => own.filter((a) => a.outcome === outcome);
    const slips = of('slip');
    return [
      {
        surah,
        clean: slips.length === 0,
        slipKeys: slips.map((a) => a.key),
        detail: {
          clean: of('clean').map((a) => a.key),
          paused: of('hesitated').map((a) => a.key),
          slipped: Object.fromEntries(
            slips.map((a) => [a.key, { words: a.errors.length, skipped: isSkipped(a) }]),
          ),
        },
      },
    ];
  });
}
