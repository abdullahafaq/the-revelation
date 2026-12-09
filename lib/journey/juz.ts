import type { JuzMeta } from '../quran/meta.ts';

const juzOf = (n: number, juzs: readonly JuzMeta[]) => juzs.find((j) => j.number === n);

/** Where a juz begins: its first surah and ayah, where "Read Juz n" opens the reader. */
export function juzStart(n: number, juzs: readonly JuzMeta[]): { surah: number; ayah: number } | null {
  const first = juzOf(n, juzs)?.ranges[0];
  return first ? { surah: first.surah, ayah: first.from } : null;
}

/**
 * A juz's span as its stop shows it, "Al-Baqarah 2:142 – Al-Baqarah 2:252": QF's surah names (the
 * surah number when a name is missing) and verse keys, from its first ayah to its last.
 */
export function juzRangeLabel(
  n: number,
  juzs: readonly JuzMeta[],
  names: ReadonlyMap<number, string>,
): string {
  const ranges = juzOf(n, juzs)?.ranges;
  const first = ranges?.[0];
  const last = ranges?.at(-1);
  if (!first || !last) return '';
  const name = (surah: number) => names.get(surah) ?? String(surah);
  return `${name(first.surah)} ${first.surah}:${first.from} – ${name(last.surah)} ${last.surah}:${last.to}`;
}
