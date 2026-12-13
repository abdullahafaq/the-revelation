import type { AyahRef } from './passage.ts';

/** How much of the ayah the reader sees while saying it back. */
type LearnPrompt = 'text' | 'first-word' | 'memory';

export type LearnStep =
  /** The reciter plays the ayah; the microphone is off. */
  | { kind: 'listen'; ayahs: readonly AyahRef[] }
  /** The reader says it back. `join` marks two ayahs said together, so the join itself is learnt. */
  | { kind: 'say'; ayahs: readonly AyahRef[]; prompt: LearnPrompt; join: boolean };

/**
 * The steps of Learn: hear an ayah, say it with the text, with its first word, then from memory. After every
 * second ayah, say the pair together.
 */
export function learnSteps(ayahs: readonly AyahRef[]): LearnStep[] {
  return ayahs.flatMap((ayah, i): LearnStep[] => {
    const own = [ayah];
    const steps: LearnStep[] = [
      { kind: 'listen', ayahs: own },
      { kind: 'say', ayahs: own, prompt: 'text', join: false },
      { kind: 'say', ayahs: own, prompt: 'first-word', join: false },
      { kind: 'say', ayahs: own, prompt: 'memory', join: false },
    ];
    const before = ayahs[i - 1];
    // Ayahs either side of a surah's end are not recited in one breath, so they are never joined.
    if (i % 2 === 1 && before && before.surah === ayah.surah && before.ayah === ayah.ayah - 1) {
      steps.push({ kind: 'say', ayahs: [before, ayah], prompt: 'memory', join: true });
    }
    return steps;
  });
}
