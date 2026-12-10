/** The juz-read record with one juz marked or unmarked; never mutates the one it is given. */
export function withJuzRead(
  record: Readonly<Record<number, string>>,
  juz: number,
  on: boolean,
  at: string,
): Record<number, string> {
  if (on) return { ...record, [juz]: at };
  const { [juz]: _removed, ...rest } = record;
  return rest;
}
