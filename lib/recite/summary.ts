import { fill } from '../text/template.ts';
import { type AyahResult, isSkipped } from './practise-result.ts';

type Copy = Record<string, string>;

/** What happened on one ayah, in a short line: "One word to check". */
export function reasonShort(
  { reason, count }: { reason: 'word' | 'skipped' | 'paused'; count: number },
  copy: Copy,
): string {
  if (reason === 'skipped') return copy.whySkipped ?? '';
  if (reason === 'paused') {
    return (
      (count === 1 ? copy.whyPausedOne : count === 2 ? copy.whyPausedTwo : undefined) ??
      fill(copy.whyPausedMany ?? '', { n: count })
    );
  }
  return count === 1 ? (copy.whyWordOne ?? '') : fill(copy.whyWordMany ?? '', { n: count });
}

/** The same in a full sentence, for the verse chosen on the end page. */
export function reasonLong(ayah: AyahResult, copy: Copy): string {
  if (ayah.outcome !== 'slip') {
    return { clean: copy.endClean, hesitated: copy.endPaused, open: copy.endOpen }[ayah.outcome] ?? '';
  }
  if (isSkipped(ayah)) return copy.endSkipped ?? '';
  if (ayah.errors.length > 1) return fill(copy.endWords ?? '', { n: ayah.errors.length });
  return (
    { wrong_word: copy.endWrongWord, omitted_word: copy.endOmittedWord, added_word: copy.endAddedWord }[
      ayah.errors[0] ?? ''
    ] ??
    copy.endOneWord ??
    ''
  );
}

/** Session seconds as `M:SS` (e.g. `0:45`, `3:12`). */
export function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Session seconds in words: "1 min 12 s". */
export function formatDuration(seconds: number, copy: Copy): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  return m > 0
    ? fill(copy.durationMinutes ?? '', { m, s: safe % 60 })
    : fill(copy.durationSeconds ?? '', { s: safe });
}
