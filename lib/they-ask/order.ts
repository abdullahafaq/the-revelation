import type { TheyAskQuestion } from '../content/schemas.ts';
import { parseVerseKey } from '../quran/verse-key.ts';

/**
 * Orders They Ask You questions by the revelation order of their first verse's surah, then by
 * ayah number within the same surah, preserving source order when two questions share an ayah
 * (e.g. 2:219).
 */
export function orderTheyAskQuestions(
  questions: readonly TheyAskQuestion[],
  revelationOrder: readonly number[],
): TheyAskQuestion[] {
  const rank = new Map<number, number>();
  revelationOrder.forEach((surah, index) => {
    rank.set(surah, index);
  });

  const keyFor = (q: TheyAskQuestion) => {
    const parsed = parseVerseKey(q.verses[0] ?? '');
    if (!parsed) return { rev: Number.MAX_SAFE_INTEGER, ayah: Number.MAX_SAFE_INTEGER };
    return {
      rev: rank.get(parsed.surah) ?? Number.MAX_SAFE_INTEGER,
      ayah: parsed.from,
    };
  };

  return questions
    .map((q, index) => ({ q, index, ...keyFor(q) }))
    .sort((a, b) => a.rev - b.rev || a.ayah - b.ayah || a.index - b.index)
    .map((item) => item.q);
}
