/** The translation the reader saved while the site still offers it, else the site default (D-086). */
export function chosenTranslationId(
  offered: readonly { id: number }[],
  saved: number | null,
  defaultId: number,
): number {
  return saved !== null && offered.some((translation) => translation.id === saved) ? saved : defaultId;
}
