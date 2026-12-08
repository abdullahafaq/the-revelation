const DAY_MS = 86_400_000;

/** One surah a day from `list`, by local day of the year (the board's rvStoryOfDay). */
export function storyOfDay(date: Date, list: readonly number[]): number {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // Rounded, so a daylight-saving hour can't land two dates on one index.
  const dayOfYear = Math.round((midnight.getTime() - new Date(date.getFullYear(), 0, 1).getTime()) / DAY_MS);
  return list[dayOfYear % list.length] ?? list[0] ?? 1;
}
