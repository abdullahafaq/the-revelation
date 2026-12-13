/** Maps a Tilawa `errorClass` to plain-English wording for the review list. */
export function formatSlipReason(errorClass: string, copy: Record<string, string>): string {
  switch (errorClass) {
    case 'omitted_word':
      return copy.slipOmittedWord ?? 'missed a word';
    case 'wrong_word':
      return copy.slipWrongWord ?? 'a different word';
    case 'added_word':
      return copy.slipAddedWord ?? 'an extra word';
    case 'skipped_passage':
      return copy.slipSkippedPassage ?? 'skipped';
    default:
      return copy.slipOther ?? 'needs review';
  }
}

/** Session seconds as `M:SS` (e.g. `0:45`, `3:12`). */
export function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
