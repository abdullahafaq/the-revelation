import type { PracticePassage } from './types.ts';

/**
 * What a reader practises: one or more stretches, each inside one surah, recited in order. Tilawa takes one
 * surah at a time, so a juz, a page or a set of slips becomes a list run one after another.
 */
export type Passage = readonly PracticePassage[];

export interface AyahRef {
  surah: number;
  ayah: number;
}

/** A verse key like "67:3". */
export type AyahKey = `${number}:${number}`;

type VersesCount = (surah: number) => number | undefined;

export const ayahKey = ({ surah, ayah }: AyahRef): AyahKey => `${surah}:${ayah}`;

/** The mushaf, open on the page this ayah is on. */
export const mushafHref = (ref: AyahRef): string => `/recite/mushaf?ayah=${ayahKey(ref)}`;

export function parseAyahKey(key: string): AyahRef | null {
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(key);
  return match ? { surah: Number(match[1]), ayah: Number(match[2]) } : null;
}

/** Everything from one ayah to another, split where the surah changes. Empty if they are out of order. */
export function passageBetween(from: AyahRef, to: AyahRef, versesCount: VersesCount): PracticePassage[] {
  const parts: PracticePassage[] = [];
  for (let surah = from.surah; surah <= to.surah; surah++) {
    const last = versesCount(surah);
    if (!last) return [];
    const fromAyah = surah === from.surah ? from.ayah : 1;
    const toAyah = surah === to.surah ? Math.min(to.ayah, last) : last;
    if (toAyah < fromAyah) return [];
    parts.push({ surah, fromAyah, toAyah });
  }
  return parts;
}

/** Exactly these ayahs and nothing between them: neighbours join into one stretch, the rest stay apart. */
export function passageOfAyahs(keys: Iterable<string>): PracticePassage[] {
  const refs = [...new Set(keys)].flatMap((key) => parseAyahKey(key) ?? []);
  refs.sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
  const parts: PracticePassage[] = [];
  for (const { surah, ayah } of refs) {
    const last = parts.at(-1);
    if (last && last.surah === surah && last.toAyah === ayah - 1) last.toAyah = ayah;
    else parts.push({ surah, fromAyah: ayah, toAyah: ayah });
  }
  return parts;
}

export function ayahsOf(passage: Passage): AyahRef[] {
  return passage.flatMap(({ surah, fromAyah, toAyah }) =>
    Array.from({ length: toAyah - fromAyah + 1 }, (_, i) => ({ surah, ayah: fromAyah + i })),
  );
}

export function countAyahs(passage: Passage): number {
  return passage.reduce((n, part) => n + part.toAyah - part.fromAyah + 1, 0);
}

/** The ayah's 1-based place in the whole passage ("Verse 2 of 6"); null when it isn't in it. */
export function placeInPassage(passage: Passage, { surah, ayah }: AyahRef): number | null {
  let before = 0;
  for (const part of passage) {
    if (part.surah === surah && ayah >= part.fromAyah && ayah <= part.toAyah) {
      return before + ayah - part.fromAyah + 1;
    }
    before += part.toAyah - part.fromAyah + 1;
  }
  return null;
}

/** The passage cut into stretches of at most `size` ayahs in a row, for Test me's question. */
export function sliceAyahs(passage: Passage, start: number, size: number): PracticePassage[] {
  return passageOfAyahs(
    ayahsOf(passage)
      .slice(start, start + size)
      .map(ayahKey),
  );
}

/**
 * Where Test me starts: any ayah with `size` ayahs still to come, never the same one twice in a row.
 * A passage shorter than that is asked from its start.
 */
export function pickTestStart(
  passage: Passage,
  size: number,
  previous: number | null,
  random: () => number = Math.random,
): number {
  const choices = countAyahs(passage) - size + 1;
  if (choices <= 1) return 0;
  if (previous === null || previous >= choices) return Math.floor(random() * choices);
  const pick = Math.floor(random() * (choices - 1));
  return pick >= previous ? pick + 1 : pick;
}

/** Checks a passage read back from storage or a link against the real surah lengths. */
export function isValidPassage(passage: Passage, versesCount: VersesCount): boolean {
  return (
    passage.length > 0 &&
    passage.every(({ surah, fromAyah, toAyah }) => {
      const last = versesCount(surah);
      return last !== undefined && fromAyah >= 1 && fromAyah <= toAyah && toAyah <= last;
    })
  );
}
