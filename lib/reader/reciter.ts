/** The reciter the reader saved while the site still shows them, else the site default. */
export function chosenReciterId(
  shown: readonly { id: number }[],
  saved: number | null,
  defaultId: number,
): number {
  return saved !== null && shown.some((reciter) => reciter.id === saved) ? saved : defaultId;
}
