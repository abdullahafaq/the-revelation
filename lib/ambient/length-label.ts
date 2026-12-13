/** The words a length is said with, e.g. "{n} min". */
export interface LengthCopy {
  lengthUnder: string;
  lengthMinutes: string;
  lengthHours: string;
  lengthHoursMinutes: string;
}

/** "9 min", "2 h 1 min", "under 1 min": whole minutes, as a person would say it. */
export function lengthLabel(seconds: number, t: LengthCopy): string {
  const minutes = Math.round(seconds / 60);
  if (seconds < 60) return t.lengthUnder;
  if (minutes < 60) return t.lengthMinutes.replace('{n}', String(minutes));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return (rest === 0 ? t.lengthHours : t.lengthHoursMinutes)
    .replace('{h}', String(hours))
    .replace('{n}', String(rest));
}

/** The length of several surahs together, or null if any of them couldn't be measured: a sum with a hole would be a guess. */
export function totalSeconds(lengths: readonly (number | null | undefined)[]): number | null {
  let total = 0;
  for (const seconds of lengths) {
    if (seconds === null || seconds === undefined) return null;
    total += seconds;
  }
  return total;
}
